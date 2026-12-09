import { beforeAll, describe, expect, it } from 'vitest';
import { classifySms } from '../../../supabase/functions/_shared/smsGuard.ts';
import { loadSmsModel, type SmsModel } from '../smsModel';
import { IGNORED_SAMPLES, TRANSACTION_SAMPLES } from './smsSamples';
import { MONEY_KINDS, syntheticSet } from './syntheticSet';
import { triageSms } from './triage';

let model: SmsModel;
beforeAll(async () => {
  model = await loadSmsModel();
});

/** A classifier that always says the same. */
const says = (kind: string, direction = 'Out', confidence = 0.99): SmsModel => ({
  predict: () => ({
    kind: { value: kind as never, confidence },
    direction: { value: direction as never, confidence },
    bank: { value: 'unknown', confidence: 0 },
    amount: null,
    balance: null,
    party: null,
    account: null,
  }),
});

const UNSEEN = 'Card purchase: your card was charged EGP 67.00 at GREEN OLIVE BAKERY';

describe('triageSms', () => {
  it.each(Object.entries(TRANSACTION_SAMPLES))('still records a known bank by itself: %s', (_key, sample) => {
    expect(triageSms(sample.sender, sample.body, model).kind).toBe('record');
    expect(triageSms(sample.sender, sample.body).kind).toBe('record');
  });

  it.each(Object.entries(IGNORED_SAMPLES))('never records: %s', (_key, sample) => {
    expect(triageSms(sample.sender, sample.body, model).kind).toBe('ignore');
  });

  it('asks about a sender it does not know, even when the rules read it', () => {
    expect(triageSms('KESTREL', UNSEEN)).toMatchObject({ kind: 'review', reason: 'new_sender', reading: { amount: 67, direction: 'Out' } });
  });

  it('records a wording the owner confirmed, for the confirmed direction only', () => {
    expect(triageSms('KESTREL', UNSEEN, undefined, () => 'Out').kind).toBe('record');
    expect(triageSms('KESTREL', UNSEEN, undefined, () => 'In').kind).toBe('review');
  });

  it('asks when the classifier disagrees about a known bank', () => {
    const { sender, body } = TRANSACTION_SAMPLES.cibCardPurchaseEn;
    expect(triageSms(sender, body, says('notice'))).toMatchObject({ kind: 'review', reason: 'disagreement' });
    expect(triageSms(sender, body, says('transaction', 'In'))).toMatchObject({ kind: 'review', reason: 'disagreement', reading: { direction: null } });
    expect(triageSms(sender, body, says('transaction', 'Out')).kind).toBe('record');
    expect(triageSms(sender, body, says('notice', 'Out', 0.5)).kind).toBe('record');
  });

  it('does not record what only the classifier reads', () => {
    expect(triageSms('CIB', 'EGP 90.00 for TEA HOUSE', says('transaction')).kind).toBe('review');
  });

  it('ignores a message only when neither reader sees money', () => {
    const limit = 'Your request about the EGP 80,000 limit was received by the branch';
    expect(triageSms('KESTREL', 'Your EGP 80,000 limit request is noted', says('notice')).kind).toBe('ignore');
    expect(triageSms('KESTREL', 'Your EGP 80,000 limit request is noted', says('notice', 'Out', 0.5)).kind).toBe('review');
    expect(triageSms('KESTREL', limit).kind).toBe('review');
  });

  it('keeps the guard above everything', () => {
    const declined = 'Your card transaction of SAR 99.00 was declined';
    expect(triageSms('SIDRA', declined, says('transaction'), () => 'Out')).toEqual({ kind: 'ignore', reason: 'declined' });
    expect(triageSms('+٢٠١٠٠١٢٣٤٥٦٧', UNSEEN, says('transaction'))).toEqual({ kind: 'ignore', reason: 'personal_sender' });
  });

  it('records a receipt that ends with an advert, with the receipt amount', () => {
    const { sender, body } = TRANSACTION_SAMPLES.orangeCashTopUpWithAdAr;
    const t = triageSms(sender, body, model);
    expect(t).toMatchObject({ kind: 'record', result: { amount: 164.29, parsed: { type: 'Mobile Top-up', direction: 'Out' } } });
    // A new sender is reviewed, and the review is prefilled from the receipt, not the advert's 540.
    expect(triageSms('ORNGWLT', body)).toMatchObject({ kind: 'review', reading: { amount: 164.29 } });
  });

  it('never offers a foreign amount as pounds', () => {
    const result = triageSms('CIB', 'Your card was charged for SAR 189.25 at PHARMACY');
    expect(result).toMatchObject({ kind: 'review', reason: 'foreign_currency', reading: { amount: null, originalAmount: 189.25, currency: 'SAR' } });
  });

  it('on the synthetic set loses no money message and records nothing from invented banks', () => {
    for (const r of syntheticSet) {
      const t = triageSms(r.sender, r.body, model);
      expect(t.kind, r.id).not.toBe('record');
      if (MONEY_KINDS.has(r.expected.kind)) expect(t.kind, r.id).toBe('review');
      if (classifySms(r.body) === 'declined') expect(t.kind, r.id).toBe('ignore');
      if (t.kind === 'review' && t.reading.currency !== 'EGP') expect(t.reading.amount, r.id).toBeNull();
    }
  });
});
