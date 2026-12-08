import { readFileSync } from 'node:fs';

export interface SetRow {
  id: string;
  sender: string;
  body: string;
  expected?: { kind: string | null; direction: string | null; amount: number | null; currency: string | null };
}

/**
 * The synthetic set, or another set named by SMS_SET (id / sender / body, with optional `expected`, see label.ts).
 * Lines whose `expected.kind` is null (unlabelled) are left out; rows without `expected` are kept.
 */
export function readSet(): SetRow[] {
  return readFileSync(process.env.SMS_SET || new URL('./synthetic-set.jsonl', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as SetRow)
    .filter((row) => row.expected?.kind !== null);
}
