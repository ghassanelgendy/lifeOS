import { describe, expect, it } from 'vitest';
import { examplesFromHistory, isTeachableCategory } from './history';
import { learnedExamples, readMemory, recordSmsCorrection, rememberMessages, saveHistory } from './learning';
import { loadSmsModel } from './index';
import { personalize } from './personal';

const memoryStore = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

const body = (amount: number) =>
  `Your Debit Card **1111 had a Successful transaction of EGP ${amount}.00 @CORNER KIOSK, your available bal.EGP 900.00`;

describe('learning from corrections', () => {
  it('ties an edit to the stored message and lets the newest edit win', () => {
    const store = memoryStore();
    rememberMessages('u', [{ key: 'k1', sender: 'QNB', body: body(15) }], store);
    const tx = { id: 't1', processing_notes: 'k1', direction: 'Out', category: 'shopping' };
    recordSmsCorrection('u', tx, { category: 'transport' }, store);
    recordSmsCorrection('u', tx, { category: 'food' }, store);
    expect(Object.values(readMemory('u', store).corrections)).toEqual([
      { sender: 'QNB', body: body(15), kind: 'transaction', direction: 'Out', category: 'food' },
    ]);
  });

  it('treats a deletion as "not a transaction" and ignores unrelated edits', () => {
    const store = memoryStore();
    rememberMessages('u', [{ key: 'k1', sender: 'QNB', body: body(15) }], store);
    recordSmsCorrection('u', { processing_notes: 'k1' }, { amount: 3 } as never, store);
    expect(learnedExamples('u', store)).toEqual([]);
    recordSmsCorrection('u', { processing_notes: 'k1' }, null, store);
    expect(learnedExamples('u', store).every((e) => e.kind === 'other')).toBe(true);
    recordSmsCorrection('u', { processing_notes: 'manual entry' }, null, store);
    expect(Object.keys(readMemory('u', store).corrections)).toEqual(['k1']);
  });

  it('puts a correction in place of the same message from history', () => {
    const store = memoryStore();
    saveHistory('u', [{ sender: '', body: body(15), category: 'shopping' }], store);
    recordSmsCorrection('u', { id: 't1', raw_sms: body(15), direction: 'Out' }, { category: 'food' }, store);
    expect(new Set(learnedExamples('u', store).map((e) => e.category))).toEqual(new Set(['food']));
  });

  it('keeps history rows only when the rules agree they are transactions', () => {
    const rows = [
      { raw_sms: body(15), sender: null, direction: 'Out', category: 'food' },
      { raw_sms: 'Dessert offers from only EGP 45 are waiting for you!', sender: null, direction: 'Out', category: 'other_expense' },
    ];
    expect(examplesFromHistory(rows)).toEqual([
      { sender: '', body: body(15), kind: 'transaction', direction: 'Out', category: 'food' },
    ]);
  });

  it('records no category on direction-only edits and keeps an earlier category correction', () => {
    const store = memoryStore();
    rememberMessages('u', [{ key: 'k1', sender: 'QNB', body: body(15) }], store);
    const tx = { id: 't1', processing_notes: 'k1', direction: 'Out', category: 'shopping' };

    recordSmsCorrection('u', tx, { direction: 'In' }, store);
    expect(readMemory('u', store).corrections.k1).toEqual({
      sender: 'QNB',
      body: body(15),
      kind: 'transaction',
      direction: 'In',
      fixedDirection: true,
    });
    expect(readMemory('u', store).corrections.k1.category).toBeUndefined();

    const afterDir = { ...tx, direction: 'In' };
    recordSmsCorrection('u', afterDir, { category: 'food' }, store);
    expect(readMemory('u', store).corrections.k1.category).toBe('food');

    const afterCat = { ...afterDir, category: 'food' };
    recordSmsCorrection('u', afterCat, { direction: 'Out' }, store);
    expect(readMemory('u', store).corrections.k1).toEqual({
      sender: 'QNB',
      body: body(15),
      kind: 'transaction',
      direction: 'Out',
      category: 'food',
      fixedDirection: true,
    });
  });

  it('strips unteachable categories from saved history in learnedExamples', () => {
    const store = memoryStore();
    saveHistory(
      'u',
      [
        { sender: 'QNB', body: body(15), kind: 'transaction', direction: 'Out', category: 'other_expense' },
        { sender: 'QNB', body: body(20), kind: 'transaction', direction: 'Out', category: 'food' },
      ],
      store,
    );
    const examples = learnedExamples('u', store);
    expect(examples).toEqual([
      { sender: 'QNB', body: body(15), kind: 'transaction', direction: 'Out', category: undefined },
      { sender: 'QNB', body: body(20), kind: 'transaction', direction: 'Out', category: 'food' },
    ]);
    expect(examples[0].category).toBeUndefined();
    expect(examples[1].category).toBe('food');
  });

  it('gives category undefined for ipn in examplesFromHistory', () => {
    const ipnBody = 'IPN transfer sent with amount EGP 1,000.00 from 1473 on 12/11 at 10:15 Ref# AB12CD';
    const result = examplesFromHistory([
      { raw_sms: ipnBody, sender: 'QNB', direction: 'Out', category: 'ipn' },
    ]);
    expect(result).toEqual([
      { sender: 'QNB', body: ipnBody, kind: 'transaction', direction: 'Out', category: undefined },
    ]);
    expect(result[0].category).toBeUndefined();
    expect(isTeachableCategory('')).toBe(false);
    expect(isTeachableCategory(null)).toBe(false);
    expect(isTeachableCategory(undefined)).toBe(false);
    expect(isTeachableCategory('other_expense')).toBe(false);
    expect(isTeachableCategory('other_income')).toBe(false);
    expect(isTeachableCategory('ipn')).toBe(false);
    expect(isTeachableCategory('food')).toBe(true);
  });
});

describe('personal model', () => {
  it('remembers a hand-set direction for the same wording only', async () => {
    const base = await loadSmsModel();
    const mine = personalize(base, [
      { sender: 'QNB', body: body(15), kind: 'transaction', direction: 'In', fixedDirection: true },
    ]);
    expect(mine.predict('QNB', body(99)).ownerDirection).toBe('In');
    expect(mine.predict('QNB', body(99).replace('CORNER KIOSK', 'OTHER SHOP')).ownerDirection).toBeNull();
  });

  it('learns a category for a merchant and leaves unfamiliar messages alone', async () => {
    const base = await loadSmsModel();
    const examples = [
      ...[15, 20, 25, 30].map((n) => ({ sender: 'QNB', body: body(n), kind: 'transaction' as const, category: 'food' })),
      ...[100, 200].map((n) => ({
        sender: 'QNB',
        body: `IPN transfer sent with amount of EGP ${n}.00 from 2222. Ref# abc.`,
        kind: 'transaction' as const,
        category: 'ipn',
      })),
    ];
    const mine = personalize(base, examples);
    expect(mine.predict('QNB', body(42)).category?.value).toBe('food');
    const unfamiliar = mine.predict('CIB', 'تم إيداع مرتب شهر نوفمبر في حسابكم');
    expect(unfamiliar.familiar).toBe(false);
    expect(unfamiliar.category).toBeNull();
    expect(unfamiliar.kind).toEqual(base.predict('CIB', 'تم إيداع مرتب شهر نوفمبر في حسابكم').kind);
  });

  it('changes its answer once corrected', async () => {
    const base = await loadSmsModel();
    const advert = body(15);
    expect(base.predict('QNB', advert).kind.value).toBe('transaction');
    const mine = personalize(base, Array.from({ length: 3 }, () => ({ sender: 'QNB', body: advert, kind: 'other' as const })));
    expect(mine.predict('QNB', advert).kind.value).toBe('other');
  });
});
