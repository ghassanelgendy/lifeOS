/**
 * Turns previously saved SMS transactions into learning examples. Old rows can be wrong (adverts
 * saved as expenses), so a row is only used when today's rules also read it as a transaction, and
 * its direction only when both agree.
 */
import { classifySms } from '../../../supabase/functions/_shared/smsGuard.ts';
import { parseBankSms } from '../androidSms/bankSms.ts';
import type { LearnedExample } from './personal.ts';

export interface HistoryRow {
  raw_sms: string | null;
  sender: string | null;
  direction: string | null;
  category: string | null;
}

const UNTEACHABLE_CATEGORIES = new Set(['other_expense', 'other_income', 'ipn']);

export function isTeachableCategory(c: string | null | undefined): boolean {
  if (!c) return false;
  const trimmed = c.trim();
  return trimmed.length > 0 && !UNTEACHABLE_CATEGORIES.has(trimmed);
}

export function examplesFromHistory(rows: HistoryRow[]): LearnedExample[] {
  const examples: LearnedExample[] = [];
  for (const row of rows) {
    const body = row.raw_sms?.trim();
    if (!body) continue;
    // History from the iOS Shortcut has no sender; a stored phone number is a forwarded copy.
    const sender = row.sender && !/^\s*\+?\d/.test(row.sender) ? row.sender : '';
    if (classifySms(body) === 'declined') {
      examples.push({ sender, body, kind: 'declined' });
      continue;
    }
    const parsed = parseBankSms(sender, body);
    if (parsed.kind !== 'transaction') continue;
    const agreed = parsed.parsed.direction === row.direction;
    examples.push({
      sender,
      body,
      kind: 'transaction',
      direction: agreed ? (row.direction as 'In' | 'Out') : undefined,
      category: isTeachableCategory(row.category) ? row.category! : undefined,
    });
  }
  return examples;
}
