import { readFileSync } from 'node:fs';

export interface SetRow {
  id: string;
  sender: string;
  body: string;
}

/** SMS_SET names another set with the same id / sender / body columns. */
export function readSet(): SetRow[] {
  return readFileSync(process.env.SMS_SET || new URL('./synthetic-set.jsonl', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as SetRow);
}
