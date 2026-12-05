import { describe, expect, it } from 'vitest';
import { syntheticSet } from './syntheticSet';
import { buildTestExport, createMasker, MAX_EXPORT } from './testExport';

/** Repeatable "random" digits. */
const counter = () => {
  let n = 0;
  return (below: number) => n++ % below;
};

describe('test sample export', () => {
  it('replaces names and digits the same way everywhere, keeping layout and currency', () => {
    const mask = createMasker(counter());
    const out = mask.body('Dear Sherif, you paid SAR 1,250.00 to SALMA WAGDY from card **4471. Salma ref AB77120');
    expect(out).not.toMatch(/Sherif|Salma|Wagdy|1,250|4471|77120/i);
    expect(out).toMatch(/^Dear Q[a-z]+, you paid SAR \d,\d{3}\.00 to Q[A-Z]+ Q[A-Z]+ from card \*\*\d{4}\./);
    const [first] = /Q[A-Z]+(?= Q[A-Z]+ from)/.exec(out)!;
    expect(out.toLowerCase()).toContain(`. ${first.toLowerCase()} ref`);
    expect(mask.body('card 4471')).toBe(`card ${/\*\*(\d{4})/.exec(out)![1]}`);
  });

  it("keeps the words that frame the owner's own card and wallet", () => {
    const mask = createMasker(counter());
    expect(mask.body('card ending 6694')).toMatch(/^card ending \d{4}$/);
    expect(mask.body('اتخصم 20 جنيه من كارتك')).toContain('من كارتك');
  });

  it('keeps Arabic-Indic digits in their script and Gulf currencies readable', () => {
    const out = createMasker(counter()).body('مرسى: خصم ٤٥٠٫٧٥ ر.س لدى محمصة الديرة. تواصل mona@example.com https://x.example/9981');
    expect(out).toMatch(/خصم [٠-٩]{3}٫[٠-٩]{2} ر\.س لدى ظ\S+ ظ\S+\./);
    expect(out).not.toMatch(/محمصة|الديرة|mona|example|9981|٤٥٠/);
  });

  it('hides sender IDs that are not known banks', () => {
    const mask = createMasker(counter());
    expect(['CIB-EG', 'NILEVERA', '19700', 'nilevera'].map((s) => mask.sender(s))).toEqual(['CIB', 'SENDERA', 'SENDERB', 'SENDERA']);
  });

  it('leaves no counterparty name or long number of the synthetic set', () => {
    for (const row of syntheticSet) {
      const out = createMasker().body(row.body);
      for (const word of (row.expected.party ?? '').split(/[\s.]+/)) {
        // "متجر" (shop) is ordinary wording.
        if (word.length > 2 && word !== 'متجر') {
          expect(out, `${row.id} ${word}`).not.toMatch(new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'iu'));
        }
      }
    }
  });

  it('writes one unlabelled line per distinct message, bounded', () => {
    const sources = Array.from({ length: MAX_EXPORT + 20 }, (_, i) => ({ sender: 'CIB', body: `charged EGP ${i}`, owner: { kind: 'other' } }));
    const { text, count } = buildTestExport([sources[0], ...sources], counter());
    expect(count).toBe(MAX_EXPORT);
    expect(JSON.parse(text.split('\n')[0])).toMatchObject({ id: 'r001', sender: 'CIB', owner: { kind: 'other' }, expected: { kind: null } });
  });
});
