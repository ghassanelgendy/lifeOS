/**
 * Post-processes a model's predictions the way a hybrid reader would:
 *   1. phone-number senders, smsGuard declines / unreadable text and payment-due notices never count;
 *   2. smsGuard reversals and refunds are incoming;
 *   3. an amount that is not literally a number in the text voids the transaction (needs review);
 *      last four digits, balance and party that are not literally in the text are dropped.
 * With --rules it also lets the shipped OTP / promotion wording veto (taken from parseBankSms).
 *
 *   node scripts/sms-bench/hybrid.ts <predictions.jsonl> <out.jsonl> [--rules]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { classifySms } from '../../supabase/functions/_shared/smsGuard.ts';
import { isPaymentDueNotice } from '../../supabase/functions/_shared/banks.ts';
import { isPhoneNumberSender, parseBankSms } from '../../src/lib/androidSms/bankSms.ts';
import { readSet } from './set.ts';

const [input, output, flag] = process.argv.slice(2);
const messages = new Map(readSet().map((m) => [m.id, m]));
const MONEY = new Set(['transaction', 'reversal', 'refund']);

const digits = (s: string) =>
  s.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf)).replace(/٫/g, '.').replace(/٬/g, ',');
const numbers = (s: string) =>
  [...digits(s).matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, '')));
const fold = (s: string) => digits(s).toLowerCase().replace(/\s+/g, ' ').trim();

const lines = readFileSync(input, 'utf8').split('\n').filter((l) => l.trim());
const out = lines.map((line) => {
  const row = JSON.parse(line);
  const m = messages.get(row.id)!;
  const p = { ...row.pred };
  const found = numbers(m.body);
  const notes: string[] = [];
  const drop = (kind: string, why: string) => {
    Object.assign(p, { kind, direction: null, amount: null });
    notes.push(why);
  };

  if (p.account_last4 && !new RegExp(`(?<!\\d)${String(p.account_last4).replace(/\D/g, '')}(?!\\d)`).test(digits(m.body))) p.account_last4 = null;
  if (p.balance != null && !found.includes(p.balance)) p.balance = null;
  if (p.party && !fold(m.body).includes(fold(p.party))) p.party = null;

  const verdict = classifySms(m.body);
  if (isPhoneNumberSender(m.sender)) drop('other', 'phone sender');
  else if (verdict === 'declined') drop('declined', 'guard declined');
  else if (verdict === 'unreadable') drop('other', 'guard unreadable');
  else if (isPaymentDueNotice(m.body)) drop('reminder', 'due notice');
  else if (verdict === 'reversal' || verdict === 'refund') {
    // The guard is sure money came back; the model still has to find the amount.
    if (p.amount != null) Object.assign(p, { kind: verdict, direction: 'in' });
  }
  if (flag === '--rules') {
    const r = parseBankSms(m.sender, m.body);
    if (r.kind === 'ignored' && (r.reason === 'otp' || r.reason === 'promotion')) drop(r.reason === 'otp' ? 'otp' : 'promo', 'wording veto');
  }
  if (MONEY.has(p.kind) && (p.amount == null || !(p.amount > 0) || !found.includes(p.amount))) drop('other', 'amount not in text');
  return JSON.stringify({ ...row, pred: p, notes });
});
writeFileSync(output, out.join('\n') + '\n');
