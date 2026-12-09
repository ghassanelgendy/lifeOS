/**
 * Turns the SMS queued by the native receiver into transactions or review items (triage.ts): parse
 * on the device, drop duplicates, upload only the parsed fields, then acknowledge. The raw body is
 * never uploaded.
 * All I/O is injected (see src/hooks/useAndroidSmsImport.ts for the real wiring).
 */
import {
  categorizeParsedTransaction,
  resolveCashFlow,
  type ParsedTransaction,
  type TransactionRule,
} from '../../../supabase/functions/_shared/smsParsing.ts';
import type { CreateInput, Transaction } from '../../types/schema';
import type { ReviewItem, ReviewStore } from './reviewStore';
import { triageSms, type SmsReading, type TrustedDirection } from './triage';
import { matchesExistingRow, smsDedupKey, type ExistingSmsRow, type SeenStore } from './dedup';
import type { SmsModel } from '../smsModel/model.ts';
import type { PersonalPrediction } from '../smsModel/personal.ts';
import { MODEL_VERSION } from '../smsModel/sharing.ts';
import type { CorpusSource, SmsCorpusEntry } from '../smsModel/corpus.ts';

export interface PendingSms {
  id: string;
  /** The user signed in when the message was captured. */
  userId: string;
  sender: string;
  body: string;
  /** SMS timestamp, epoch ms. */
  timestamp: number;
  /** Native capture source (`android_live` or `android_backfill`). */
  source?: 'android_live' | 'android_backfill';
}

export type SmsTransactionInsert = CreateInput<Transaction> & {
  user_id: string;
  source: 'sms';
  sender: string;
  parsed_successfully: true;
  processing_notes: string;
  cash_flow: string;
};

export interface SmsIngestDeps {
  userId: string;
  readPending(limit: number): Promise<PendingSms[]>;
  acknowledge(ids: string[]): Promise<void>;
  /** Existing rows dated within [from, to] and the user's active rules, highest priority first. */
  fetchContext(from: string, to: string): Promise<{ existing: ExistingSmsRow[]; rules: TransactionRule[] }>;
  insert(rows: SmsTransactionInsert[]): Promise<void>;
  seen: SeenStore;
  /** Messages waiting for the owner, kept on the device. */
  review: Pick<ReviewStore, 'add' | 'remove'>;
  trusted?: TrustedDirection;
  /** On-device classifier. Without it (or if loading fails) the rules decide alone. */
  loadModel?(): Promise<SmsModel>;
  /** Keeps imported message texts on the device so later corrections can teach the model. */
  remember?(messages: Array<{ key: string; sender: string; body: string }>): void;
  /** Captures every non-personal financial SMS (recorded, review, ignored, duplicate) for AI training. */
  collectCorpus?(entries: SmsCorpusEntry[]): Promise<unknown> | void;
}

/** Below this the learned category is not used. */
const CATEGORY_CONFIDENCE = 0.8;
const INCOME_CATEGORIES = new Set(['salary', 'freelance', 'investment', 'other_income']);

export interface SmsIngestResult {
  imported: number;
  duplicates: number;
  ignored: number;
  /** Newly listed for the owner to look at. */
  review: number;
}

export const SMS_PAGE_SIZE = 100;

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const shiftDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** A user rule with a broken regular expression must not block every import. */
function usableRules(rules: TransactionRule[]): TransactionRule[] {
  return rules.filter((rule) => {
    try {
      if (rule.entity_pattern) new RegExp(rule.entity_pattern, 'i');
      return true;
    } catch {
      return false;
    }
  });
}

/** A message the owner has confirmed or dismissed is never offered again. */
export const resolvedKey = (smsId: string) => `review:${smsId}`;

/** The database row for one message, however it was read. */
export function smsRow(row: {
  userId: string;
  sender: string;
  timestamp: number;
  key: string;
  parsed: ParsedTransaction;
  amount: number;
  type: 'income' | 'expense';
  category: string;
}): SmsTransactionInsert {
  const { parsed, type } = row;
  const at = new Date(row.timestamp);
  return {
    user_id: row.userId,
    type,
    category: row.category as Transaction['category'],
    amount: row.amount,
    description: parsed.entity || (parsed.bank === 'Unknown' ? parsed.type : `${parsed.type} - ${parsed.bank}`),
    date: localDate(at),
    time: localTime(at),
    is_recurring: false,
    bank: parsed.bank === 'Unknown' ? undefined : parsed.bank,
    transaction_type: parsed.type,
    entity: parsed.entity ?? undefined,
    direction: parsed.direction === 'In' ? 'In' : 'Out',
    account: parsed.account ?? undefined,
    source: 'sms',
    sender: row.sender,
    parsed_successfully: true,
    processing_notes: row.key,
    cash_flow: resolveCashFlow(parsed, type),
  };
}

/** The owner's rules and curated merchants come first; then what the phone has learned, if it fits the cash flow. */
function categorize(parsed: ParsedTransaction, rules: TransactionRule[], learned: string | null) {
  const { type, category, categorySource } = categorizeParsedTransaction(parsed, rules);
  const useLearned =
    learned &&
    categorySource !== 'rule' &&
    categorySource !== 'curated' &&
    parsed.type !== 'Reversal' &&
    parsed.type !== 'Refund' &&
    learned !== 'other_expense' &&
    learned !== 'other_income' &&
    INCOME_CATEGORIES.has(learned) === (type === 'income');
  return { type, category: useLearned ? learned : category };
}

/** The window of rows a message could already be among. */
export function dedupWindow(timestamps: number[]): [from: string, to: string] {
  const dates = timestamps.map((t) => localDate(new Date(t))).sort();
  return [shiftDays(dates[0], -1), shiftDays(dates[dates.length - 1], 1)];
}

export function existingMatch(
  message: { key: string; amount: number; parsed: Pick<ParsedTransaction, 'direction' | 'account' | 'time'>; timestamp: number },
  rows: ExistingSmsRow[],
): number {
  const at = new Date(message.timestamp);
  const times = [localTime(at).slice(0, 5)];
  if (message.parsed.time) times.push(message.parsed.time.slice(0, 5));
  const { direction, account } = message.parsed;
  return rows.findIndex((row) =>
    matchesExistingRow({ key: message.key, amount: message.amount, direction, account, date: localDate(at), times }, row),
  );
}

function buildCorpusEntry(
  sms: PendingSms,
  triage: ReturnType<typeof triageSms>,
  overrideReason?: string | null,
  parsedCategory?: string | null,
): SmsCorpusEntry | null {
  if (triage.kind === 'ignore' && triage.reason === 'personal_sender') return null;
  const source: CorpusSource = sms.source === 'android_backfill' ? 'android_backfill' : 'android_live';
  const receivedAt = Number.isFinite(sms.timestamp) ? new Date(sms.timestamp).toISOString() : null;
  const base: SmsCorpusEntry = {
    sender: sms.sender,
    body: sms.body.trim(),
    source,
    received_at: receivedAt,
    triage_kind: triage.kind,
    triage_reason: overrideReason !== undefined ? overrideReason : triage.kind === 'record' ? null : triage.reason,
    model_version: MODEL_VERSION,
  };
  if (triage.kind === 'ignore') return base;
  const parsed = triage.kind === 'record' ? triage.result.parsed : triage.reading.parsed;
  const amount =
    triage.kind === 'record'
      ? triage.result.amount
      : (triage.reading.rules?.amount ?? triage.reading.amount ?? triage.reading.originalAmount ?? null);
  const currency = triage.kind === 'record' ? triage.result.currency : triage.reading.currency;
  return {
    ...base,
    parsed_bank: parsed.bank === 'Unknown' ? null : parsed.bank,
    parsed_type: parsed.type === 'Unknown' ? null : parsed.type,
    parsed_direction: parsed.direction === 'In' || parsed.direction === 'Out' ? parsed.direction : 'None',
    parsed_amount: amount,
    parsed_currency: currency ?? null,
    parsed_entity: parsed.entity ?? null,
    parsed_category: parsedCategory ?? null,
  };
}

async function ingestPage(messages: PendingSms[], deps: SmsIngestDeps, result: SmsIngestResult): Promise<void> {
  const done: string[] = [];
  const keys = new Set<string>();
  const candidates = [];
  const corpusEntries: SmsCorpusEntry[] = [];
  const model = messages.length > 0 ? await deps.loadModel?.().catch(() => undefined) : undefined;

  for (const sms of messages) {
    // Captured for another account: drop it rather than file it under this one.
    if (sms.userId !== deps.userId) {
      done.push(sms.id);
      continue;
    }
    if (deps.seen.has(resolvedKey(sms.id))) {
      result.duplicates++;
      done.push(sms.id);
      if (deps.collectCorpus) {
        const triage = triageSms(sms.sender, sms.body, model, deps.trusted);
        const entry = buildCorpusEntry(sms, triage, triage.kind === 'ignore' ? triage.reason : 'duplicate');
        if (entry) corpusEntries.push(entry);
      }
      continue;
    }
    const triage = triageSms(sms.sender, sms.body, model, deps.trusted);
    if (triage.kind === 'ignore') {
      result.ignored++;
      done.push(sms.id);
      if (deps.collectCorpus) {
        const entry = buildCorpusEntry(sms, triage);
        if (entry) corpusEntries.push(entry);
      }
      continue;
    }
    const reading: SmsReading | null = triage.kind === 'review' ? triage.reading : null;
    let parsed = triage.kind === 'record' ? triage.result.parsed : triage.reading.parsed;
    const reference = triage.kind === 'record' ? triage.result.reference : triage.reading.reference;
    const amount = triage.kind === 'record' ? triage.result.amount : (triage.reading.rules?.amount ?? triage.reading.amount ?? triage.reading.originalAmount ?? 0);
    const currency = triage.kind === 'record' ? triage.result.currency : (triage.reading.currency ?? '');
    const key = smsDedupKey({
      sender: sms.sender,
      amount,
      currency,
      timestamp: sms.timestamp,
      account: parsed.account,
      // Without an amount, two messages in one minute would look alike.
      reference: reference ?? (amount ? null : sms.id),
    });
    const prediction = model?.predict(sms.sender, sms.body) as Partial<PersonalPrediction> | undefined;
    const learned = prediction?.category;
    const learnedCategory = learned && learned.confidence >= CATEGORY_CONFIDENCE ? learned.value : null;
    if (keys.has(key) || deps.seen.has(key)) {
      result.duplicates++;
      done.push(sms.id);
      if (deps.collectCorpus) {
        const cat = categorize(parsed, [], learnedCategory).category;
        const entry = buildCorpusEntry(
          sms,
          triage,
          triage.kind === 'review' ? triage.reason : 'duplicate',
          cat,
        );
        if (entry) corpusEntries.push(entry);
      }
      continue;
    }
    keys.add(key);
    // What the owner set by hand on this exact wording beats the rules.
    const fixed = prediction?.ownerDirection;
    if (!reading && fixed && fixed !== parsed.direction) {
      parsed = { ...parsed, direction: fixed, cashFlow: fixed === 'In' ? 'Cash In (+)' : 'Cash Out (-)' };
    }
    candidates.push({
      sms,
      triage,
      key,
      parsed,
      amount,
      reading,
      reason: triage.kind === 'review' ? triage.reason : null,
      learnedCategory,
    });
  }

  if (candidates.length > 0) {
    const { existing, rules } = await deps.fetchContext(...dedupWindow(candidates.map((c) => c.sms.timestamp)));
    const activeRules = usableRules(rules);
    const unmatched = [...existing];
    const rows: SmsTransactionInsert[] = [];
    const waiting: ReviewItem[] = [];
    const settled: string[] = [];
    const recorded: typeof candidates = [];

    // Certain readings claim existing rows first.
    for (const c of [...candidates].sort((a, b) => Number(!!a.reading) - Number(!!b.reading))) {
      const { type, category } = categorize(c.parsed, activeRules, c.learnedCategory);
      const match = existingMatch({ ...c, timestamp: c.sms.timestamp }, unmatched);
      if (deps.collectCorpus) {
        const entry = buildCorpusEntry(
          c.sms,
          c.triage,
          match >= 0 && !c.reading ? 'duplicate' : c.reason,
          category,
        );
        if (entry) corpusEntries.push(entry);
      }
      if (match >= 0) {
        unmatched.splice(match, 1); // one existing row explains one message
        result.duplicates++;
        settled.push(c.key);
        continue;
      }
      if (c.reading) {
        const r = c.reading;
        waiting.push({
          id: c.sms.id,
          userId: deps.userId,
          sender: c.sms.sender,
          body: c.sms.body,
          timestamp: c.sms.timestamp,
          key: c.key,
          reason: c.reason!,
          amount: r.amount,
          currency: r.currency,
          originalAmount: r.originalAmount,
          direction: r.direction,
          entity: c.parsed.entity,
          account: c.parsed.account,
          bank: c.parsed.bank,
          type: c.parsed.type,
          category: r.direction ? category : null,
          rules: r.rules ? { ...r.rules, entity: c.parsed.entity } : null,
        });
        continue;
      }
      recorded.push(c);
      rows.push(
        smsRow({
          userId: deps.userId,
          sender: c.sms.sender,
          timestamp: c.sms.timestamp,
          key: c.key,
          parsed: c.parsed,
          amount: c.amount,
          type,
          category,
        }),
      );
    }

    // Saved before anything is acknowledged: a failure leaves the messages queued.
    const listed = await deps.review.add(waiting);
    result.review += listed;
    result.duplicates += waiting.length - listed;

    if (rows.length > 0) {
      await deps.insert(rows);
      deps.remember?.(recorded.map((c) => ({ key: c.key, sender: c.sms.sender, body: c.sms.body })));
      // A message listed earlier can be certain now (a confirmed wording, a backfill).
      await deps.review.remove(recorded.map((c) => c.sms.id));
    }
    result.imported += rows.length;
    deps.seen.add([...settled, ...recorded.map((c) => c.key)]);
    done.push(...candidates.map((c) => c.sms.id));
  }

  if (corpusEntries.length > 0 && deps.collectCorpus) {
    try {
      await deps.collectCorpus(corpusEntries);
    } catch {
      // Never block or fail transaction ingestion if corpus collection fails.
    }
  }

  if (done.length > 0) await deps.acknowledge(done);
}

/**
 * Drains the queue page by page. If fetching or inserting fails it throws, and the unprocessed
 * messages stay queued for the next app resume.
 */
export async function ingestPendingSms(deps: SmsIngestDeps): Promise<SmsIngestResult> {
  const result: SmsIngestResult = { imported: 0, duplicates: 0, ignored: 0, review: 0 };
  const attempted = new Set<string>();
  for (;;) {
    const page = await deps.readPending(SMS_PAGE_SIZE);
    // Stop when empty, or if an acknowledged message is handed out again.
    if (page.length === 0 || page.some((m) => attempted.has(m.id))) return result;
    page.forEach((m) => attempted.add(m.id));
    await ingestPage(page, deps, result);
    if (page.length < SMS_PAGE_SIZE) return result;
  }
}
