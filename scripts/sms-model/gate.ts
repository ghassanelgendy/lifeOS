/**
 *   node scripts/sms-model/gate.ts old-weights.json new-weights.json
 *
 * Fails (exit 1) when the new weights lose more than a point on frozen-eval.jsonl, which is never
 * trained on. Also run `pnpm test` with the new weights before shipping them.
 */
import { readFileSync } from 'node:fs';
import { createSmsModel } from '../../src/lib/smsModel/model.ts';
import { evaluate, readLabelled, report } from './evaluate.ts';

const METRICS = ['kind', 'direction', 'amount', 'party', 'non-transaction rejected'];
const frozen = readLabelled(readFileSync(new URL('./frozen-eval.jsonl', import.meta.url), 'utf8'));
const [before, after] = [process.argv[2], process.argv[3]].map((path) => evaluate(createSmsModel(JSON.parse(readFileSync(path, 'utf8'))), frozen));
report('current', before);
report('new', after);
const ratio = (s: [number, number] | undefined) => (s ? s[0] / s[1] : 0);
const worse = METRICS.filter((m) => ratio(before[m]) - ratio(after[m]) > 0.01);
if (worse.length) {
  console.error(`REJECTED: worse on ${worse.join(', ')}`);
  process.exit(1);
}
console.log('ACCEPTED');
