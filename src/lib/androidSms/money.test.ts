import { describe, expect, it } from 'vitest';
import { normalizeDigits } from '../../../supabase/functions/_shared/smsGuard.ts';
import { TransactionParser } from '../../../supabase/functions/_shared/smsParsing.ts';
import { detectCurrency, parseBankSms, prepareBody } from './bankSms';
import { hasCurrency, movedAmount, moneyMentions } from './money';
import { syntheticSet, MONEY_KINDS } from './syntheticSet';

describe('Arabic-Indic digits', () => {
  it('become ASCII, with their separators', () => {
    expect(normalizeDigits('١٬٢٥٠٫٧٥ و ۴۵')).toBe('1,250.75 و 45');
  });

  it('are read by the shared parser, which keeps the original text', () => {
    const body = 'تم خصم مبلغ ٣٠٠٫٥٠ جنيه من حسابك';
    expect(new TransactionParser().parse(body, 'CIB')).toMatchObject({ amount: '300.50', originalMessage: body });
  });

  it('are read on the device, with the pound abbreviated', () => {
    expect(parseBankSms('CIB', 'تم خصم مبلغ ١٬٢٥٠ ج.م من حسابك رقم ****٥٦٧٨ لدى AMAZON')).toMatchObject({
      kind: 'transaction',
      amount: 1250,
      currency: 'EGP',
    });
  });
});

describe('detectCurrency', () => {
  it.each<[string, string | null]>([
    ['EGP 20', 'EGP'], ['20 L.E', 'EGP'], ['مبلغ 20 ج.م', 'EGP'], ['20 جنيه', 'EGP'], ['E£20', 'EGP'],
    ['مبلغ 76.00 ر.س', 'SAR'], ['20 ريال سعودي', 'SAR'], ['20 ريال قطري', 'QAR'], ['20 درهم', 'AED'], ['85.250 د.ك', 'KWD'],
    ['QAR 950.00', 'QAR'], ['KWD12.500', 'KWD'], ['$ 4', 'USD'], ['£4', 'GBP'], ['TRY 90', 'TRY'], ['20 جنيه استرليني', 'GBP'],
    ['مبلغ 20 ريال', null], ['20 دينار', null], ['you owe 20', null], ['Please try 20 times', null],
  ])('%s', (body, currency) => {
    expect(detectCurrency(prepareBody(body))).toBe(currency);
  });

  it('does not call a message with two currencies Egyptian', () => {
    expect(detectCurrency('Card charged USD 10.00. Balance EGP 500')).toBe('USD');
  });
});

describe('moneyMentions', () => {
  it('tells the amount from the balance and the fee', () => {
    const found = moneyMentions('Fee EGP 2. You paid EGP 350.00. Available balance EGP 900');
    expect(found.map((m) => [m.value, m.balance, m.fee])).toEqual([[2, false, true], [350, false, false], [900, true, false]]);
    expect(movedAmount(found)?.value).toBe(350);
  });

  it('never offers a balance as the amount', () => {
    expect(movedAmount(moneyMentions('رصيد محفظتك 299.50 جنيه'))).toBeNull();
  });
});

describe('synthetic set: money from invented banks', () => {
  const money = syntheticSet.filter((r) => MONEY_KINDS.has(r.expected.kind));

  it('all reaches the parser, with the right currency and amount offered', () => {
    expect(money).toHaveLength(46);
    for (const r of money) {
      const body = prepareBody(r.body);
      expect(hasCurrency(body), r.id).toBe(true);
      expect(detectCurrency(body), r.id).toBe(r.expected.currency);
      expect(movedAmount(moneyMentions(body))?.value, r.id).toBe(r.expected.amount);
    }
  });
});
