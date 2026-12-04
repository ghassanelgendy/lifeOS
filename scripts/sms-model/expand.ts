/** Fills the placeholders of approved shared templates with synthetic values, keeping exact spans. */
import { BANKS, type SmsBank, type SmsTag } from '../../src/lib/smsModel/labels.ts';
import { rng, type Example } from './data.ts';

const WORDS = ['ZENKO', 'MARTIX', 'ORBAN', 'dear', 'info', 'today', 'متجر', 'سوبرماركت', 'خدمة', 'جديد'];
const PARTIES = ['LUMEN STORE', 'KAVRO MARKET', 'OMAR NABIL', 'متجر النخيل', '01000000000', 'BRIXO CAFE'];
const TAG: Record<string, SmsTag> = { AMT: 'AMOUNT', BAL: 'BALANCE', PARTY: 'PARTY', ACC: 'ACCOUNT' };

export interface ReviewedRow {
  sender: string;
  template: string;
  kind: 'transaction' | 'other' | 'declined';
  direction: 'In' | 'Out' | null;
  approved: boolean;
}

export function expand(rows: ReviewedRow[], seed = 11, copies = 3): Example[] {
  const random = rng(seed);
  const pick = <V>(list: readonly V[]): V => list[Math.floor(random() * list.length)];
  const digits = (n: number) => Array.from({ length: n }, () => Math.floor(random() * 10)).join('');
  const fill = (slot: string) => {
    if (slot === 'AMT' || slot === 'BAL') return `${1 + Math.floor(random() * 9000)}.${digits(2)}`;
    if (slot === 'PARTY') return pick(PARTIES);
    if (slot === 'ACC') return `****${digits(4)}`;
    if (slot === 'REF') return digits(9);
    return digits(2);
  };

  return rows.filter((r) => r.approved === true).flatMap((row) =>
    Array.from({ length: copies }, () => {
      let body = '';
      const spans: Example['spans'] = [];
      for (const part of row.template.split(/(\{[A-Z]+\}|§)/)) {
        if (part === '§') body += pick(WORDS);
        else if (/^\{[A-Z]+\}$/.test(part)) {
          const slot = part.slice(1, -1);
          const value = fill(slot);
          if (TAG[slot]) spans.push([body.length, body.length + value.length, TAG[slot]]);
          body += value;
        } else body += part;
      }
      const bank: SmsBank = (BANKS as readonly string[]).includes(row.sender) ? (row.sender as SmsBank) : 'unknown';
      return { sender: row.sender, body, kind: row.kind, direction: row.direction, bank, spans, template: row.template };
    }),
  );
}
