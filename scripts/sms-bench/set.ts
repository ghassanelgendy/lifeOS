import { readFileSync } from 'node:fs';

export interface SetRow {
  id: string;
  sender: string;
  body: string;
}

export function readSet(): SetRow[] {
  return readFileSync(new URL('./synthetic-set.jsonl', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as SetRow);
}
