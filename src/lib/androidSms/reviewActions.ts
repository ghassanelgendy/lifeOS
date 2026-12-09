/**
 * The owner's decision on a listed message: record it, or say it moved no money. Either way the
 * phone learns from it, and redacted sharing happens only if the owner has opted in (sharing.ts).
 */
import type { ParsedTransaction } from '../../../supabase/functions/_shared/smsParsing.ts';
import { recordSmsCorrection, recordSmsVerdict, rememberMessages, trustFormat } from '../smsModel/learning.ts';
import { flushSamples, queueSample, type SampleLabel } from '../smsModel/sharing.ts';
import { updateCorpusOwnerLabel } from '../smsModel/corpus.ts';
import { fallbackType } from './bankSms';
import type { SeenStore } from './dedup';
import { dedupWindow, existingMatch, resolvedKey, smsRow, type SmsIngestDeps, type SmsTransactionInsert } from './ingest';
import type { ReviewItem, ReviewStore } from './reviewStore';

export interface ReviewDecision {
  /** In EGP, as the owner checked or typed it. */
  amount: number;
  direction: 'In' | 'Out';
  entity: string;
  category: string;
}

export interface ReviewDeps {
  userId: string;
  fetchContext: SmsIngestDeps['fetchContext'];
  insert(rows: SmsTransactionInsert[]): Promise<void>;
  seen: SeenStore;
  store: Pick<ReviewStore, 'remove'>;
}

function parsedFor(item: ReviewItem, decision: ReviewDecision): ParsedTransaction {
  const asRead = decision.direction === item.direction && item.type !== 'Unknown';
  return {
    bank: item.bank,
    type: asRead ? item.type : fallbackType(item.body, decision.direction),
    entity: decision.entity.trim() || null,
    direction: decision.direction,
    amount: String(decision.amount),
    account: item.account,
    date: null,
    time: null,
    cashFlow: decision.direction === 'In' ? 'Cash In (+)' : 'Cash Out (-)',
    originalMessage: item.body,
  };
}

function share(userId: string, key: string, label: SampleLabel): void {
  if (queueSample(userId, { processing_notes: key }, label)) void flushSamples(userId);
}

const confirming = new Map<string, Promise<unknown>>();

/** 'duplicate' when the transaction turns out to be recorded already; nothing is added then. */
export function confirmReview(item: ReviewItem, decision: ReviewDecision, deps: ReviewDeps): Promise<'added' | 'duplicate'> {
  // The row cannot be found while it is still uploading, so a second confirmation waits for the first.
  const id = `${deps.userId}:${item.key}`;
  const running = confirming.get(id);
  if (running) return running.then(() => 'duplicate' as const);
  const run = record(item, decision, deps).finally(() => confirming.delete(id));
  confirming.set(id, run);
  return run;
}

async function record(item: ReviewItem, decision: ReviewDecision, deps: ReviewDeps): Promise<'added' | 'duplicate'> {
  const amount = Math.round(decision.amount * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('An amount is needed');
  const parsed = parsedFor(item, decision);
  const { existing } = await deps.fetchContext(...dedupWindow([item.timestamp]));
  const recorded = existingMatch({ key: item.key, amount, parsed, timestamp: item.timestamp }, existing) >= 0;

  if (!recorded) {
    await deps.insert([
      smsRow({
        userId: deps.userId,
        sender: item.sender,
        timestamp: item.timestamp,
        key: item.key,
        parsed,
        amount,
        type: decision.direction === 'In' ? 'income' : 'expense',
        category: decision.category,
      }),
    ]);
    const message = { sender: item.sender, body: item.body };
    rememberMessages(deps.userId, [{ ...message, key: item.key }]);
    recordSmsCorrection(
      deps.userId,
      { processing_notes: item.key, direction: item.direction, entity: item.entity },
      { direction: decision.direction, category: decision.category },
    );
    // Trust only a reading that was right as it stood.
    const { rules } = item;
    if (rules && item.currency === 'EGP' && rules.amount === amount && rules.direction === decision.direction) {
      trustFormat(deps.userId, { ...message, entity: rules.entity, direction: decision.direction });
    }
    if (item.direction && item.direction !== decision.direction) {
      share(deps.userId, item.key, { kind: 'transaction', direction: decision.direction });
    }
    void updateCorpusOwnerLabel(deps.userId, item.sender, item.body, {
      kind: 'transaction',
      direction: decision.direction,
      category: decision.category,
    });
  }

  deps.seen.add([item.key, resolvedKey(item.id)]);
  await deps.store.remove([item.id]);
  return recorded ? 'duplicate' : 'added';
}

export async function dismissReview(item: ReviewItem, kind: 'other' | 'declined', deps: Pick<ReviewDeps, 'userId' | 'seen' | 'store'>): Promise<void> {
  const message = { sender: item.sender, body: item.body };
  rememberMessages(deps.userId, [{ ...message, key: item.key }]);
  recordSmsVerdict(deps.userId, item.key, { ...message, entity: item.rules?.entity ?? item.entity }, kind);
  share(deps.userId, item.key, { kind, direction: null });
  void updateCorpusOwnerLabel(deps.userId, item.sender, item.body, { kind, direction: null });
  deps.seen.add([item.key, resolvedKey(item.id)]);
  await deps.store.remove([item.id]);
}
