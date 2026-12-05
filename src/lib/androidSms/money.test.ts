import { describe, expect, it } from 'vitest';
import { normalizeDigits } from '../../../supabase/functions/_shared/smsGuard.ts';
import { TransactionParser } from '../../../supabase/functions/_shared/smsParsing.ts';
import { detectCurrency, parseBankSms, prepareBody } from './bankSms';
import { hasCurrency, movedAmount, moneyMentions, unsafeAmount } from '../../../supabase/functions/_shared/money.ts';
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

describe('nothing but pounds is recorded as pounds', () => {
  const body = (amount: string) => `Your Debit Card ****1473 was charged ${amount} at LULU. Available balance EGP 5000.00`;

  it.each(['KD 5.000', 'QR 75.00', 'BD 3.500', 'RO 4.500', 'Rs 450', '20 US Dollars', '20.00 usd', 'MUR 450'])(
    'leaves %s to the owner, never a number from elsewhere in the message',
    (amount) => {
      expect(parseBankSms('QNB', body(amount)).kind).toBe('ignored');
      const parsed = new TransactionParser().parse(body(amount), 'QNB');
      expect(unsafeAmount(body(amount), Number(parsed.amount))).not.toBeNull();
    },
  );

  it.each<[string, string, number]>([
    ['a foreign amount beside an Egyptian balance', 'From HSBC: AMAZON Purchase USD 35.00- Your available balance is EGP 10,000.00', 35],
    ['the limit instead of the Turkish lira spent', 'Your card ending with 1234 was charged TRY 1200.00 at SHOP. Available limit EGP 9,000', 9000],
    ['dollars written in Arabic', 'تم خصم 100 دولار من بطاقة 1234 عند AMAZON المتاح 5000 جنيه', 100],
  ])('refuses %s', (_name, text, amount) => {
    expect(unsafeAmount(text, amount)).toBe('foreign_currency');
  });

  it.each<[string, number]>([
    ['Your Debit Card ****1473 was charged at SHOP. Available balance EGP 5000.00', 1473],
    ['KESTREL Card 8820 tap-to-pay. Remaining 2,331.75 EGP', 8820],
    ['تم استلام طلبكم لإصدار دفتر شيكات للحساب **3305. الرسوم 100 ج.م', 3305],
  ])('refuses a card or account number as the amount: %s', (text, amount) => {
    expect(unsafeAmount(text, amount)).toBe('not_amount');
  });

  it.each<[string, number]>([
    ['Your card was charged EGP 120.00 at UBER. Available limit EGP 9,000', 120],
    ['Successful transaction with 100.00 amount . Your new balance is EGP 0.50', 100],
    ['Purchase of USD 10.00 (EGP 500.00) at SHOP', 500],
    ['تم خصم مبلغ 250 ج.م من بطاقة ****1473', 250],
  ])('accepts %s', (text, amount) => {
    expect(unsafeAmount(text, amount)).toBeNull();
  });
});
