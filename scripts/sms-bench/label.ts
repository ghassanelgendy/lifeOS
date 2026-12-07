/* Labels an export made by the app's "Export test samples";
 * keep the file outside the repository (it comes from real messages). */
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import process from 'node:process';

interface Line {
  id: string; sender: string; body: string; tags: string[]; party_alt: string[];
  owner?: { kind: string; direction?: string } | null;
  expected: {
    kind: string | null; direction: string | null; amount: number | null; currency: string | null;
    party: string | null; account_last4: string | null; balance: number | null;
  };
}

const KINDS = new Set([
  'transaction', 'reversal', 'refund', 'declined', 'otp', 'promo', 'reminder', 'balance', 'other',
]);
const MONEY_KINDS = new Set(['transaction', 'reversal', 'refund']);

const parseNum = (raw: string): number | null => {
  const s = raw.replaceAll(',', '');
  return s && Number.isFinite(Number(s)) ? Number(s) : null;
};

async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: node scripts/sms-bench/label.ts <file.jsonl>');
    process.exitCode = 1;
    return;
  }
  const lines = readFileSync(file, 'utf8')
    .split(/\r?\n/).filter((l) => l.trim()).map((l) => JSON.parse(l) as Line);

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  async function ask<T>(prompt: string, parse: (raw: string) => T | undefined): Promise<T> {
    for (;;) {
      const res = parse((await rl.question(prompt)).trim());
      if (res !== undefined) return res;
    }
  }
  try {
    for (const [i, line] of lines.entries()) {
      if (line.expected.kind !== null) continue;
      console.log(`\n${i + 1}/${lines.length}  ${line.sender}\n${line.body}`);
      if (line.owner) {
        console.log(`owner: ${line.owner.kind}${line.owner.direction ? ` (${line.owner.direction})` : ''}`);
      }
      const defKind = line.owner?.kind.toLowerCase() ?? '';
      const kind = await ask(`kind (${[...KINDS].join('/')} | s/q)${defKind ? ` [${defKind}]` : ''}: `, (r) => {
        const low = r.toLowerCase();
        if (low === 's' || low === 'q') return low;
        const v = low || defKind;
        return KINDS.has(v) ? v : undefined;
      });
      if (kind === 's') continue;
      if (kind === 'q') break;

      if (MONEY_KINDS.has(kind)) {
        const defDir = line.owner?.direction?.toLowerCase() ?? '';
        const direction = await ask(`direction (in/out)${defDir ? ` [${defDir}]` : ''}: `, (r) => {
          const v = (r || defDir).toLowerCase();
          return v === 'in' || v === 'out' ? v : undefined;
        });
        const amount = await ask('amount: ', (r) => {
          const n = parseNum(r);
          return n !== null && n > 0 ? n : undefined;
        });
        const currency = await ask('currency [EGP]: ', (r) => {
          const v = (r || 'EGP').toUpperCase();
          return /^[A-Z]{3}$/.test(v) ? v : undefined;
        });
        const party = (await rl.question('party: ')).trim() || null;
        const account_last4 = await ask<string | null>('account last 4: ', (r) => (r === '' ? null : /^\d{4}$/.test(r) ? r : undefined));
        const balance = await ask<number | null>('balance: ', (r) => (r === '' ? null : (parseNum(r) ?? undefined)));
        line.expected = { kind, direction, amount, currency, party, account_last4, balance };
      } else {
        line.expected = { kind, direction: null, amount: null, currency: null, party: null, account_last4: null, balance: null };
      }
      writeFileSync(file, `${lines.map((l) => JSON.stringify(l)).join('\n')}\n`, 'utf8');
    }
  } finally {
    rl.close();
  }
  console.log(`\n${lines.filter((l) => l.expected.kind !== null).length}/${lines.length} labelled`);
}
await main();
