/**
 * Runs the shipped reader on the synthetic set. Writes two prediction files:
 *   current.jsonl     parseBankSms (guard + rules + the ~300 KB classifier), as the app calls it
 *   classifier.jsonl  the classifier's own opinion with no rules around it
 *
 *   node scripts/sms-bench/current.ts <out-dir>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { detectCurrency, parseBankSms } from '../../src/lib/androidSms/bankSms.ts';
import { createSmsModel } from '../../src/lib/smsModel/model.ts';
import { readSet } from './set.ts';

const out = process.argv[2];
// SMS_WEIGHTS / SMS_TAG score a retrained copy (train-varied.sh) under separate file names.
const weightsUrl = process.env.SMS_WEIGHTS ?? new URL('../../src/lib/smsModel/weights.json', import.meta.url);
const tag = process.env.SMS_TAG ?? '';
const weightsText = readFileSync(weightsUrl, 'utf8');
const t0 = performance.now();
const model = createSmsModel(JSON.parse(weightsText));
const loadMs = performance.now() - t0;

const last4 = (account: string | null) => account?.replace(/\D/g, '').slice(-4) || null;
const REASON_KIND: Record<string, string> = { otp: 'otp', promotion: 'promo', declined: 'declined' };
const CLASSIFIER_KIND: Record<string, string> = { transaction: 'transaction', declined: 'declined', otp: 'otp', promotion: 'promo', notice: 'reminder', other: 'other' };

const current: string[] = [];
const alone: string[] = [];
for (const m of readSet()) {
  let start = performance.now();
  const r = parseBankSms(m.sender, m.body, model);
  let ms = performance.now() - start;
  const pred =
    r.kind === 'transaction'
      ? {
          kind: r.parsed.type === 'Reversal' ? 'reversal' : r.parsed.type === 'Refund' ? 'refund' : 'transaction',
          direction: r.parsed.direction === 'In' ? 'in' : r.parsed.direction === 'Out' ? 'out' : null,
          amount: r.amount, currency: r.currency, party: r.parsed.entity, account_last4: last4(r.parsed.account), balance: null,
        }
      : { kind: REASON_KIND[r.reason] ?? 'other', direction: null, amount: null, currency: null, party: null, account_last4: null, balance: null };
  current.push(JSON.stringify({ id: m.id, ms, pred, reason: r.kind === 'ignored' ? r.reason : null }));

  start = performance.now();
  const p = model.predict(m.sender, m.body);
  ms = performance.now() - start;
  const money = p.kind.value === 'transaction';
  alone.push(JSON.stringify({
    id: m.id, ms,
    pred: {
      kind: CLASSIFIER_KIND[p.kind.value], direction: money ? p.direction.value.toLowerCase() : null,
      amount: money ? (p.amount?.value ?? null) : null, currency: money ? detectCurrency(m.body) : null,
      party: money ? (p.party?.value ?? null) : null, account_last4: last4(p.account?.value ?? null), balance: p.balance?.value ?? null,
    },
  }));
}
writeFileSync(`${out}/current${tag}.jsonl`, current.join('\n') + '\n');
writeFileSync(`${out}/classifier${tag}.jsonl`, alone.join('\n') + '\n');
const meta = { fileBytes: Buffer.byteLength(weightsText), loadMs, peakRssMb: process.resourceUsage().maxRSS / 1024 };
writeFileSync(`${out}/current${tag}.meta.json`, JSON.stringify(meta));
writeFileSync(`${out}/classifier${tag}.meta.json`, JSON.stringify(meta));
console.log(meta);
