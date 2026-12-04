/**
 *   node scripts/sms-model/aggregate.ts rows.jsonl > candidates.jsonl
 *
 * The project owner exports rows.jsonl (one JSON object per line) with:
 *
 *   select s.user_id, s.sender, s.template, s.kind, s.direction
 *   from sms_training_samples s
 *   join auth.users u on u.id = s.user_id and u.created_at < now() - interval '30 days'
 *   where exists (select 1 from transactions t where t.user_id = s.user_id and t.source = 'sms');
 *
 * Read every candidate, set "approved": true on the good ones, then
 * `node scripts/sms-model/train.ts --templates candidates.jsonl`. Keep both files out of git.
 */
import { readFileSync } from 'node:fs';
import { aggregate } from '../../src/lib/smsModel/aggregate.ts';
import { VOCABULARY } from '../../src/lib/smsModel/vocab.ts';

const rows = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
for (const candidate of aggregate(rows, VOCABULARY)) console.log(JSON.stringify(candidate));
