/**
 * Turns the SMS queued by the native receiver into transactions: parse on the device, drop
 * duplicates, upload only the parsed fields, then acknowledge. The raw body is never uploaded.
 * All I/O is injected (see src/hooks/useAndroidSmsImport.ts for the real wiring).
 */
import {
  categorizeParsedTransaction,
  resolveCashFlow,
  type TransactionRule,
} from '../../../supabase/functions/_shared/smsParsing.ts';
import type { CreateInput, Transaction } from '../../types/schema';
import { parseBankSms } from './bankSms';
import { matchesExistingRow, smsDedupKey, type ExistingSmsRow, type SeenStore } from './dedup';
import type { SmsModel } from '../smsModel/model.ts';
import type { PersonalPrediction } from '../smsModel/personal.ts';

export interface PendingSms {
  id: string;
  /** The user signed in when the message was captured. */
  userId: string;
  sender: string;
  body: string;
  /** SMS timestamp, epoch ms. */
  timestamp: number;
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
  /** On-device classifier. Without it (or if loading fails) the rules decide alone. */
  loadModel?(): Promise<SmsModel>;
  /** Keeps imported message texts on the device so later corrections can teach the model. */
  remember?(messages: Array<{ key: string; sender: string; body: string }>): void;
}

/** Below this the learned category is not used. */
const CATEGORY_CONFIDENCE = 0.8;
const INCOME_CATEGORIES = new Set(['salary', 'freelance', 'investment', 'other_income']);

export interface SmsIngestResult {
  imported: number;
  duplicates: number;
  ignored: number;
  /** Part of `ignored`: transactions in a foreign currency, which need to be added by hand. */
  foreign: number;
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

async function ingestPage(messages: PendingSms[], deps: SmsIngestDeps, result: SmsIngestResult): Promise<void> {
  const done: string[] = [];
  const keys = new Set<string>();
  const candidates = [];
  const model = messages.length > 0 ? await deps.loadModel?.().catch(() => undefined) : undefined;

  for (const sms of messages) {
    // Captured for another account: drop it rather than file it under this one.
    if (sms.userId !== deps.userId) {
      done.push(sms.id);
      continue;
    }
    const parsed = parseBankSms(sms.sender, sms.body, model);
    if (parsed.kind === 'ignored') {
      result.ignored++;
      if (parsed.reason === 'foreign_currency') result.foreign++;
      done.push(sms.id);
      continue;
    }
    const key = smsDedupKey({
      sender: sms.sender,
      amount: parsed.amount,
      currency: parsed.currency,
      timestamp: sms.timestamp,
      account: parsed.parsed.account,
      reference: parsed.reference,
    });
    if (keys.has(key) || deps.seen.has(key)) {
      result.duplicates++;
      done.push(sms.id);
      continue;
    }
    keys.add(key);
    const prediction = model?.predict(sms.sender, sms.body) as Partial<PersonalPrediction> | undefined;
    const learned = prediction?.category;
    // What the owner set by hand on this exact wording beats the rules.
    const fixed = prediction?.ownerDirection;
    if (fixed && fixed !== parsed.parsed.direction) {
      parsed.parsed = { ...parsed.parsed, direction: fixed, cashFlow: fixed === 'In' ? 'Cash In (+)' : 'Cash Out (-)' };
    }
    candidates.push({
      sms,
      key,
      ...parsed,
      learnedCategory: learned && learned.confidence >= CATEGORY_CONFIDENCE ? learned.value : null,
      at: new Date(sms.timestamp),
    });
  }

  if (candidates.length > 0) {
    const dates = candidates.map((c) => localDate(c.at)).sort();
    const { existing, rules } = await deps.fetchContext(shiftDays(dates[0], -1), shiftDays(dates[dates.length - 1], 1));
    const activeRules = usableRules(rules);
    const unmatched = [...existing];
    const rows: SmsTransactionInsert[] = [];

    for (const c of candidates) {
      const date = localDate(c.at);
      const time = localTime(c.at);
      const times = [time.slice(0, 5)];
      if (c.parsed.time) times.push(c.parsed.time.slice(0, 5));
      const match = unmatched.findIndex((row) =>
        matchesExistingRow(
          { key: c.key, amount: c.amount, direction: c.parsed.direction, account: c.parsed.account, date, times },
          row,
        ),
      );
      if (match >= 0) {
        unmatched.splice(match, 1); // one existing row explains one message
        result.duplicates++;
        continue;
      }
      const categorized = categorizeParsedTransaction(c.parsed, activeRules);
      const { type } = categorized;
      // The owner's rules and curated merchants come first; then what the phone has learned, if it fits the cash flow.
      const learned = c.learnedCategory;
      const category =
        learned &&
        categorized.categorySource !== 'rule' &&
        categorized.categorySource !== 'curated' &&
        c.parsed.type !== 'Reversal' &&
        c.parsed.type !== 'Refund' &&
        learned !== 'other_expense' &&
        learned !== 'other_income' &&
        INCOME_CATEGORIES.has(learned) === (type === 'income')
          ? learned
          : categorized.category;
      rows.push({
        user_id: deps.userId,
        type,
        category: category as Transaction['category'],
        amount: c.amount,
        description: c.parsed.entity || (c.parsed.bank === 'Unknown' ? c.parsed.type : `${c.parsed.type} - ${c.parsed.bank}`),
        date,
        time,
        is_recurring: false,
        bank: c.parsed.bank === 'Unknown' ? undefined : c.parsed.bank,
        transaction_type: c.parsed.type,
        entity: c.parsed.entity ?? undefined,
        direction: c.parsed.direction === 'In' ? 'In' : 'Out',
        account: c.parsed.account ?? undefined,
        source: 'sms',
        sender: c.sms.sender,
        parsed_successfully: true,
        processing_notes: c.key,
        cash_flow: resolveCashFlow(c.parsed, type),
      });
    }

    if (rows.length > 0) {
      await deps.insert(rows);
      const inserted = new Set(rows.map((r) => r.processing_notes));
      deps.remember?.(
        candidates.filter((c) => inserted.has(c.key)).map((c) => ({ key: c.key, sender: c.sms.sender, body: c.sms.body })),
      );
    }
    result.imported += rows.length;
    deps.seen.add(candidates.map((c) => c.key));
    done.push(...candidates.map((c) => c.sms.id));
  }

  if (done.length > 0) await deps.acknowledge(done);
}

/**
 * Drains the queue page by page. If fetching or inserting fails it throws, and the unprocessed
 * messages stay queued for the next app resume.
 */
export async function ingestPendingSms(deps: SmsIngestDeps): Promise<SmsIngestResult> {
  const result: SmsIngestResult = { imported: 0, duplicates: 0, ignored: 0, foreign: 0 };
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
