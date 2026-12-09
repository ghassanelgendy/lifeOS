import type { Transaction } from '../../types/schema';

/**
 * One fee schedule, e.g. InstaPay: 0.1% with a 0.5 minimum and a 20 maximum. Fees are derived on read
 * from these rules, never stored, so editing a rule re-prices every transaction at once.
 */
export interface FeeRule {
  id: string;
  label: string;
  /** Bank the rule applies to (case-insensitive); empty means any bank. */
  bank: string;
  /** Words that must appear in the transaction type, entity or description (any of them, `|` separated); empty means any. */
  match: string;
  /** Percent of the amount, 0.1 means 0.1%. */
  percent: number;
  /** Fixed part added to the percentage. */
  flat: number;
  /** The fee is never below this. */
  min: number;
  /** The fee is never above this; 0 means no ceiling. */
  max: number;
  enabled: boolean;
}

export const DEFAULT_FEE_RULES: FeeRule[] = [
  { id: 'instapay', label: 'InstaPay transfer', bank: '', match: 'instapay|ipn', percent: 0.1, flat: 0, min: 0.5, max: 20, enabled: true },
];

const round2 = (n: number) => Math.round(n * 100) / 100;
const FEE_ROW = /\b(fees?|charges?)\b/i;

function haystack(t: Pick<Transaction, 'transaction_type' | 'entity' | 'description'>): string {
  return `${t.transaction_type ?? ''} ${t.entity ?? ''} ${t.description ?? ''}`.toLowerCase();
}

function matches(rule: FeeRule, t: Transaction): boolean {
  if (rule.bank.trim() && (t.bank ?? '').trim().toLowerCase() !== rule.bank.trim().toLowerCase()) return false;
  const words = rule.match.toLowerCase().split('|').map((w) => w.trim()).filter(Boolean);
  return words.length === 0 || words.some((w) => haystack(t).includes(w));
}

/** A rule that names a bank and wording beats one that names only one of them. */
function specificity(rule: FeeRule): number {
  return (rule.bank.trim() ? 2 : 0) + (rule.match.trim() ? 1 : 0);
}

/** The fee charged on money that left an account. Zero for income, notices, voided rows and rows that are fees themselves. */
export function computeFee(t: Transaction, rules: FeeRule[]): number {
  if (t.is_notice || t.void_reason || t.is_self_transfer) return 0;
  const out = t.direction === 'Out' || (t.direction !== 'In' && t.type !== 'income');
  const amount = Number(t.amount) || 0;
  if (!out || amount <= 0 || FEE_ROW.test(t.transaction_type ?? '')) return 0;
  const rule = rules
    .filter((r) => r.enabled && matches(r, t))
    .sort((a, b) => specificity(b) - specificity(a))[0];
  if (!rule) return 0;
  let fee = (amount * rule.percent) / 100 + rule.flat;
  fee = Math.max(fee, rule.min);
  if (rule.max > 0) fee = Math.min(fee, rule.max);
  return round2(Math.max(fee, 0));
}

/** What the transaction really cost or brought in: the amount plus its fee when money left. */
export function flowAmount(t: Pick<Transaction, 'amount' | 'fee'>): number {
  return (Number(t.amount) || 0) + (Number(t.fee) || 0);
}
