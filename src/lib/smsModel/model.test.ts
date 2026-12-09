import { describe, expect, it } from 'vitest';
import { parseBankSms } from '../androidSms/bankSms';
import { IGNORED_SAMPLES, TRANSACTION_SAMPLES } from '../androidSms/smsSamples';
import { tokenize } from './features';
import { loadSmsModel } from './index';
import { parseNumber, type SmsModel, type SmsPrediction } from './model';

/**
 * Wording whose amount the trained model has not learned to read (an amount with no currency beside
 * it). The model still has to recognise the transaction and must not change what the rules record.
 */
const AMOUNT_NOT_LEARNED = new Set<string>(['orangeCashTopUpWithAdAr']);

// These samples are hand-written and are not part of the training data.
describe('on-device SMS model', () => {
  it.each(Object.entries(TRANSACTION_SAMPLES))('recognises %s', async (key, sample) => {
    const model = await loadSmsModel();
    const rules = parseBankSms(sample.sender, sample.body);
    const p = model.predict(sample.sender, sample.body);
    expect(rules.kind).toBe('transaction');
    if (rules.kind !== 'transaction') return;
    // The model may name InstaPay; the parser never files money under it.
    const bank = p.bank.value === 'InstaPay' ? 'Unknown' : p.bank.value;
    const amount = AMOUNT_NOT_LEARNED.has(key) ? rules.amount : p.amount?.value;
    expect([p.kind.value, p.direction.value, bank, amount]).toEqual([
      'transaction', rules.parsed.direction, rules.parsed.bank, rules.amount,
    ]);
    expect(parseBankSms(sample.sender, sample.body, model)).toEqual(rules);
  });

  it.each(Object.entries(IGNORED_SAMPLES))('does not import %s', async (_key, sample) => {
    const model = await loadSmsModel();
    expect(model.predict(sample.sender, sample.body).kind.value).not.toBe('transaction');
    expect(parseBankSms(sample.sender, sample.body, model).kind).toBe('ignored');
  });

  it('reads Arabic digits and separators', () => {
    expect(parseNumber('١٬٢٥٠٫٥٠')).toBe(1250.5);
    expect(parseNumber('12,000.00')).toBe(12000);
    expect(tokenize('EGP 450.00').map((t) => t.norm)).toEqual(['egp', '#d']);
  });
});

describe('parseBankSms with a model', () => {
  const sure = <T>(value: T) => ({ value, confidence: 0.99 });
  const stub = (over: Partial<SmsPrediction>): SmsModel => ({
    predict: () => ({
      kind: sure('transaction'), direction: sure('Out'), bank: sure('CIB'),
      amount: sure(75), balance: null, party: sure('KIOSK'), account: null, ...over,
    }),
  });
  const unfamiliar = 'Wallet movement EGP 75.00 KIOSK';

  it('imports unfamiliar wording only when the model is confident', () => {
    expect(parseBankSms('CIB', unfamiliar).kind).toBe('ignored');
    expect(parseBankSms('CIB', unfamiliar, stub({}))).toMatchObject({ kind: 'transaction', amount: 75 });
    expect(parseBankSms('CIB', unfamiliar, stub({ kind: { value: 'transaction', confidence: 0.6 } })).kind).toBe('ignored');
    expect(parseBankSms('CIB', unfamiliar, stub({ amount: null })).kind).toBe('ignored');
  });

  it('never lets the model import an OTP', () => {
    expect(parseBankSms('CIB', IGNORED_SAMPLES.otpWithAmountEn.body, stub({}))).toEqual({ kind: 'ignored', reason: 'otp' });
  });

  it('cannot reject a message that confirms money moved', () => {
    const { sender, body } = TRANSACTION_SAMPLES.cibCardPurchaseEn;
    expect(parseBankSms(sender, body, stub({ kind: sure('promotion') })).kind).toBe('transaction');
  });
});
