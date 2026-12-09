import { describe, expect, it } from 'vitest';
import { parseBankSms } from './bankSms';
import { IGNORED_SAMPLES, TRANSACTION_SAMPLES } from './smsSamples';

type Expected = [bank: string, direction: 'In' | 'Out', type: string, amount: number, entity: string | null, account: string | null];

const EXPECTED: Record<keyof typeof TRANSACTION_SAMPLES, Expected> = {
  cibCardPurchaseEn: ['CIB', 'Out', 'Card Purchase', 450, 'CARREFOUR MAADI', '****1234'],
  cibCreditEn: ['CIB', 'In', 'Credit', 12000, null, '****5678'],
  cibDebitAr: ['CIB', 'Out', 'Debit', 300, 'VODAFONE EG', '****5678'],
  nbeCardPurchaseAr: ['NBE', 'Out', 'Card Purchase', 250, 'CARREFOUR', '****7788'],
  nbeInstantTransferInAr: ['NBE', 'In', 'IPN In', 1500, 'AHMED MOHAMED', null],
  nbeInstantTransferOutAr: ['NBE', 'Out', 'IPN Out', 700, 'MONA ALI', null],
  banqueMisrDebitAr: ['Banque Misr', 'Out', 'Debit', 1250, 'AMAZON EG', '****4321'],
  banqueMisrCreditEn: ['Banque Misr', 'In', 'Credit', 5000, null, '****4321'],
  qnbCardPurchaseEn: ['QNB', 'Out', 'Card Purchase', 320.5, 'TALABAT', '****1473'],
  qnbIpnSentEn: ['QNB', 'Out', 'IPN Out', 1000, null, '1473'],
  hsbcPurchaseEn: ['HSBC', 'Out', 'Purchase', 780, 'CARREFOUR CITY STARS', '****9876'],
  hsbcIpnInEn: ['HSBC', 'In', 'IPN In', 2500, 'AHMED ALI', '025-123456-001'],
  // InstaPay is not a bank: the app places these by account number when it reads them.
  instapaySentEn: ['Unknown', 'Out', 'Transfer Out', 600, 'mohamed@instapay', '****2211'],
  instapayReceivedAr: ['Unknown', 'In', 'Transfer In', 300, 'sara@instapay', '****2211'],
  vodafoneCashReceivedAr: ['Vodafone Cash', 'In', 'Credit', 150, '01001234567', null],
  vodafoneCashSentAr: ['Vodafone Cash', 'Out', 'Transfer Out', 80, '01111234567', null],
  orangeCashReceivedEn: ['Orange Cash', 'In', 'Transfer In', 200, '01234567890', null],
  orangeCashTopUpWithAdAr: ['Orange Cash', 'Out', 'Mobile Top-up', 164.29, '01001234567', null],
};

describe('parseBankSms: transactions from banks used in Egypt', () => {
  it.each(Object.entries(TRANSACTION_SAMPLES))('%s', (key, sample) => {
    const result = parseBankSms(sample.sender, sample.body);
    expect(result.kind).toBe('transaction');
    if (result.kind !== 'transaction') return;
    const { parsed, amount, currency } = result;
    expect([parsed.bank, parsed.direction, parsed.type, amount, parsed.entity, parsed.account]).toEqual(
      EXPECTED[key as keyof typeof TRANSACTION_SAMPLES],
    );
    expect(currency).toBe('EGP');
  });

  it('extracts bank references', () => {
    const ref = (key: keyof typeof TRANSACTION_SAMPLES) => {
      const s = TRANSACTION_SAMPLES[key];
      const r = parseBankSms(s.sender, s.body);
      return r.kind === 'transaction' ? r.reference : undefined;
    };
    expect(ref('cibCreditEn')).toBe('TRX88231');
    expect(ref('nbeInstantTransferInAr')).toBe('55667788');
    expect(ref('qnbIpnSentEn')).toBe('AB12CD');
    expect(ref('cibCardPurchaseEn')).toBeNull();
    expect(ref('orangeCashTopUpWithAdAr')).toBe('25000012345678');
  });

  it('reads a receipt that ends with an advert from the receipt only', () => {
    const { body } = TRANSACTION_SAMPLES.orangeCashTopUpWithAdAr;
    // Without the sender the wallet is still found (it is named only in the advert).
    for (const sender of ['Orange Cash', 'OrangeEG']) {
      const r = parseBankSms(sender, body);
      expect(r.kind).toBe('transaction');
      if (r.kind === 'transaction') expect([r.amount, r.parsed.type, r.parsed.entity]).toEqual([164.29, 'Mobile Top-up', '01001234567']);
    }
  });

  it('still ignores the advert on its own', () => {
    const ad = TRANSACTION_SAMPLES.orangeCashTopUpWithAdAr.body.split('\n')[1];
    expect(parseBankSms('Orange Cash', ad)).toEqual({ kind: 'ignored', reason: 'promotion' });
  });
});

describe('parseBankSms: messages that must be ignored', () => {
  it.each(Object.entries(IGNORED_SAMPLES))('%s', (_key, sample) => {
    expect(parseBankSms(sample.sender, sample.body).kind).toBe('ignored');
  });

  it('ignores OTP and promotions even when they mention an amount', () => {
    expect(parseBankSms('CIB', IGNORED_SAMPLES.otpWithAmountEn.body)).toEqual({ kind: 'ignored', reason: 'otp' });
    expect(parseBankSms('BanqueMisr', 'رمز التحقق لعملية بمبلغ 500 جنيه هو 112233')).toEqual({ kind: 'ignored', reason: 'otp' });
    expect(parseBankSms('CIB', 'Win EGP 10,000 when you pay with your card. T&Cs apply')).toEqual({ kind: 'ignored', reason: 'promotion' });
  });

  it('never trusts a phone-number sender', () => {
    expect(parseBankSms('+201001234567', TRANSACTION_SAMPLES.cibCardPurchaseEn.body)).toEqual({
      kind: 'ignored',
      reason: 'personal_sender',
    });
  });

  it('does not record a foreign-currency amount as EGP', () => {
    expect(
      parseBankSms('CIB', 'Your CIB credit card ending with 1234 was charged for USD 9.99 at SPOTIFY on 12/11/2026'),
    ).toEqual({ kind: 'ignored', reason: 'foreign_currency' });
  });
});

describe('wording found in real messages', () => {
  const parse = (body: string) => parseBankSms('BANK', body);

  it('reads thousands in HSBC cash withdrawals', () => {
    expect(parse('From HSBC: 01SEP26 ATM Cash Withdrawal from 025-111***-001 EGP 1,000.00- Your available balance is EGP 42.05'))
      .toMatchObject({ kind: 'transaction', amount: 1000, parsed: { direction: 'Out' } });
  });

  it('takes the top-up amount, not the wallet balance', () => {
    expect(parse('Successfully recharged to 01000000000 with 100.00 amount . Your Orange Cash current balance is EGP 0.50. Transaction ID 123456'))
      .toMatchObject({ kind: 'transaction', amount: 100 });
  });

  it('keeps a receipt that ends with an advert', () => {
    expect(parse('Successful money transfer of EGP 500.00 to 01000000000, transfer fee EGP 0.00, your current balance is EGP 9.00. An offer you cant miss! Get 65% off a subscription'))
      .toMatchObject({ kind: 'transaction', amount: 500, parsed: { direction: 'Out' } });
  });

  it('reads money received into a wallet as incoming', () => {
    expect(parse('You have received EGP 500.00 from Test Person, your current balance is EGP 500.50. Orange Cash'))
      .toMatchObject({ kind: 'transaction', amount: 500, parsed: { direction: 'In' } });
  });
});
