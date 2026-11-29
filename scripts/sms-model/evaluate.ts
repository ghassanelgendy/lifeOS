/**
 *   node scripts/sms-model/evaluate.ts labelled.jsonl     score the shipped weights
 */
import { readFileSync } from 'node:fs';
import { BANKS } from '../../src/lib/smsModel/labels.ts';
import { createSmsModel, parseNumber, type SmsModel } from '../../src/lib/smsModel/model.ts';
import type { Example } from './data.ts';

export function readLabelled(jsonl: string): Example[] {
  return jsonl.split('\n').filter((l) => l.trim()).map((line, n) => {
    const r = JSON.parse(line);
    if (typeof r.body !== 'string' || !r.kind) throw new Error(`line ${n + 1}: "body" and "kind" are required`);
    const spans: Example['spans'] = [];
    for (const [key, tag] of [['amount', 'AMOUNT'], ['balance', 'BALANCE'], ['party', 'PARTY'], ['account', 'ACCOUNT']] as const) {
      if (r[key] == null || r[key] === '') continue;
      let at = r.body.indexOf(String(r[key]));
      let length = String(r[key]).length;
      if (at < 0 && (tag === 'AMOUNT' || tag === 'BALANCE')) {
        // The label is a number; find however the message wrote it.
        for (const m of r.body.matchAll(/[0-9٠-٩]+(?:[.,٫٬][0-9٠-٩]+)*/g)) {
          if (parseNumber(m[0]) === Number(r[key])) { at = m.index; length = m[0].length; break; }
        }
      }
      if (at >= 0) spans.push([at, at + length, tag]);
    }
    return { sender: r.sender ?? '', body: r.body, kind: r.kind, direction: r.direction ?? null, bank: BANKS.includes(r.bank) ? r.bank : 'unknown', spans, template: '' };
  });
}

export function evaluate(model: SmsModel, examples: Example[]) {
  const score: Record<string, [number, number]> = {};
  const add = (name: string, ok: boolean) => {
    const s = (score[name] ??= [0, 0]);
    s[0] += ok ? 1 : 0;
    s[1]++;
  };
  for (const e of examples) {
    const p = model.predict(e.sender, e.body);
    add('kind', p.kind.value === e.kind);
    if (e.kind === 'transaction') add('transaction caught', p.kind.value === 'transaction');
    else add('non-transaction rejected', p.kind.value !== 'transaction');
    if (e.direction && e.kind === 'transaction') add('direction', p.direction.value === e.direction);
    if (e.bank !== 'unknown') add('bank', p.bank.value === e.bank);
    if (e.kind !== 'transaction') continue;
    for (const [tag, got] of [['AMOUNT', p.amount?.value], ['PARTY', p.party?.value]] as const) {
      const span = e.spans.find((s) => s[2] === tag);
      if (!span) continue;
      const want = e.body.slice(span[0], span[1]);
      add(tag.toLowerCase(), tag === 'AMOUNT' ? got === parseNumber(want) : got === want);
    }
  }
  return score;
}

export function report(title: string, score: ReturnType<typeof evaluate>) {
  console.log(`— ${title}`);
  for (const [name, [ok, n]] of Object.entries(score)) console.log(`  ${name.padEnd(26)} ${((100 * ok) / n).toFixed(1).padStart(5)}%  (${ok}/${n})`);
}

if (process.argv[1]?.endsWith('evaluate.ts') && process.argv[2]) {
  const weights = JSON.parse(readFileSync(new URL('../../src/lib/smsModel/weights.json', import.meta.url), 'utf8'));
  report(process.argv[2], evaluate(createSmsModel(weights), readLabelled(readFileSync(process.argv[2], 'utf8'))));
}
