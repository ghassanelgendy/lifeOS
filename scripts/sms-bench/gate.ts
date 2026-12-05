/**
 * What the app would do with each message (triage.ts), with the shipped classifier and nothing
 * learned: recorded, listed for review, or ignored. SMS_SET names another labelled file.
 *
 *   node scripts/sms-bench/gate.ts [--ids]
 */
import { readFileSync } from 'node:fs';
import { triageSms } from '../../src/lib/androidSms/triage.ts';
import { createSmsModel } from '../../src/lib/smsModel/model.ts';
import { readSet } from './set.ts';

const model = createSmsModel(JSON.parse(readFileSync(new URL('../../src/lib/smsModel/weights.json', import.meta.url), 'utf8')));
const MONEY = new Set(['transaction', 'reversal', 'refund']);
const table: Record<string, Record<string, string[]>> = { money: {}, 'not money': {}, declined: {} };
let recordedRight = 0;
let recorded = 0;

for (const row of readSet()) {
  const t = triageSms(row.sender, row.body, model);
  const kind = row.expected.kind ?? '';
  const group = MONEY.has(kind) ? 'money' : kind === 'declined' ? 'declined' : 'not money';
  (table[group][t.kind] ??= []).push(row.id);
  if (t.kind === 'record') {
    recorded++;
    const { parsed, amount, currency } = t.result;
    if (MONEY.has(kind) && parsed.direction.toLowerCase() === row.expected.direction && amount === row.expected.amount && currency === row.expected.currency) {
      recordedRight++;
    }
  }
}

for (const [group, outcomes] of Object.entries(table)) {
  const parts = ['record', 'review', 'ignore'].map((o) => `${o} ${outcomes[o]?.length ?? 0}`);
  console.log(`${group}: ${parts.join(', ')}`);
  if (process.argv.includes('--ids')) console.log(outcomes);
}
console.log(`recorded automatically: ${recorded}, right: ${recordedRight}`);
