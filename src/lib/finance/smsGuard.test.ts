import { describe, expect, it } from 'vitest';
import { classifySms, normalizeSms, unreverseWords } from '../../../supabase/functions/_shared/smsGuard.ts';
import {
  TransactionParser,
  categorizeParsedTransaction,
  getDefaultCategory,
  isPromotionQuickFilter,
  withoutTrailingAd,
  type ParsedTransaction,
} from '../../../supabase/functions/_shared/smsParsing.ts';
import { moneyMentions, movedAmount, unsafeAmount } from '../../../supabase/functions/_shared/money.ts';
import { parseBankSms } from '../androidSms/bankSms';
import { TRANSACTION_SAMPLES } from '../androidSms/smsSamples';
import { examplesFromHistory } from '../smsModel/history';
import type { SmsModel } from '../smsModel/model';
import { adjustDailyTotals, analyzeLedger, cashFlowFilter } from './ledger';
import type { Transaction } from '../../types/schema';

const ENGLISH_DECLINED = [
  'Your Debit Card ****1111 transaction of EGP 99.00 @ TESTSHOP was declined due to insufficient funds',
  'Your card ****1111 was charged EGP 99.00 at TESTSHOP. Transaction rejected',
  'Payment of EGP 99.00 at TESTSHOP failed. Your card was not charged',
];

const ARABIC_DECLINED = [
  'لم يتم خصم مبلغ 250.00 جنيه، العملية مرفوضة',
  'عملية مرفوضة: تم خصم 250.00 جم من بطاقة رقم 7788 عند TESTSHOP',
  'تـم رفـض تم خصم 250.00 جم',
  'تم رف\u200Fض تم خصم 250.00 جم',
  'ةضوفرم ةيلمعلا 250.00 جم',
];

const REVERSALS = [
  'Transaction of EGP 99.00 on your card ****1111 at TESTSHOP has been reversed',
  'تم عكس عملية خصم 250.00 جم من بطاقة رقم 7788',
  'تم إلغاء عملية الشراء وتم رد مبلغ 250.00 جم',
];

const REFUNDS = [
  'تم استرداد مبلغ 250.00 جنيه إلى بطاقتك من TESTSHOP',
];

const OK_EXTRA = [
  'تم خصم 100 جم. للإلغاء اتصل 19000',
  'تم خصم 100 جم. لن يتم خصم أي رسوم',
  'EGP 50 charged at TESTSHOP. استرداد نقدي 10% على مشترياتك',
];

const alwaysTransactionModel: SmsModel = {
  predict: () => ({
    kind: { value: 'transaction', confidence: 1.0 },
    direction: { value: 'Out', confidence: 1.0 },
    bank: { value: 'NBE', confidence: 1.0 },
    amount: { value: 250, confidence: 1.0 },
    balance: null,
    party: { value: 'TESTSHOP', confidence: 1.0 },
    account: { value: '****7788', confidence: 1.0 },
  }),
};

let seq = 0;
function tx(over: Partial<Transaction>): Transaction {
  const direction = over.direction ?? 'Out';
  return {
    id: `g${++seq}`,
    type: direction === 'In' ? 'income' : 'expense',
    category: direction === 'In' ? 'other_income' : 'shopping',
    amount: 250,
    date: '2026-11-20',
    time: '12:00',
    is_recurring: false,
    bank: 'NBE',
    direction,
    transaction_type: direction === 'In' ? 'Reversal' : 'Card Purchase',
    source: 'sms',
    created_at: '',
    updated_at: '',
    ...over,
  };
}

describe('smsGuard: classifySms', () => {
  it.each([...ENGLISH_DECLINED, ...ARABIC_DECLINED])('classifies declined: %s', (msg) => {
    expect(classifySms(msg)).toBe('declined');
  });

  it.each(REVERSALS)('classifies reversal: %s', (msg) => {
    expect(classifySms(msg)).toBe('reversal');
  });

  it.each(REFUNDS)('classifies refund: %s', (msg) => {
    expect(classifySms(msg)).toBe('refund');
  });

  it('classifies whole-string reversed Arabic messages as unreadable or declined', () => {
    expect(classifySms('4321 ةقاطب نم هينج 250.00 مصخ مت')).toBe('unreadable');
    expect(classifySms('هينج 250.00 غلبم ضفر مت')).toBe('declined');
  });

  it('unreverses Arabic words while preserving word order, digits, and Latin text', () => {
    expect(unreverseWords(normalizeSms('ةضوفرم ةيلمعلا 250.00 TESTSHOP'))).toBe('مرفوضه العمليه 250.00 testshop');
  });

  it.each(Object.entries(TRANSACTION_SAMPLES))('does not flag sample %s', (_key, sample) => {
    expect(classifySms(sample.body)).toBe('ok');
  });

  it.each(OK_EXTRA)('does not flag legitimate transaction: %s', (msg) => {
    expect(classifySms(msg)).toBe('ok');
  });
});

describe('bankSms & history guardrails', () => {
  it.each(ARABIC_DECLINED)('ignores Arabic declined SMS even when model predicts transaction at 1.0: %s', (msg) => {
    expect(parseBankSms('NBE', msg, alwaysTransactionModel)).toEqual({
      kind: 'ignored',
      reason: 'declined',
    });
  });

  it('learns declined history rows as kind declined', () => {
    const examples = examplesFromHistory([
      { raw_sms: ARABIC_DECLINED[0], sender: 'NBE', direction: 'Out', category: 'shopping' },
    ]);
    expect(examples).toEqual([{ sender: 'NBE', body: ARABIC_DECLINED[0], kind: 'declined' }]);
  });
});

describe('TransactionParser guardrails', () => {
  it('marks English declined SMS with skipInsert true and Unknown cashFlow', () => {
    const parsed = new TransactionParser().parse(ENGLISH_DECLINED[0], 'QNB');
    expect(parsed.skipInsert).toBe(true);
    expect(parsed.type).toBe('Declined');
    expect(parsed.direction).toBe('None');
    expect(parsed.cashFlow).toBe('Unknown');
    expect(parsed.verdict).toBe('declined');
  });

  it('parses and categorizes reversal and refund as income', () => {
    const parser = new TransactionParser();
    const rev = parser.parse(REVERSALS[0], 'QNB');
    expect(rev.type).toBe('Reversal');
    expect(rev.direction).toBe('In');
    expect(rev.cashFlow).toBe('Cash In (+)');
    expect(
      categorizeParsedTransaction(rev, [{ entity_pattern: 'TESTSHOP', category: 'shopping', type: 'expense' }]).type,
    ).toBe('income');

    const ref = parser.parse(REFUNDS[0], 'NBE');
    expect(ref.type).toBe('Refund');
    expect(ref.direction).toBe('In');
    expect(ref.cashFlow).toBe('Cash In (+)');
    expect(categorizeParsedTransaction(ref, []).type).toBe('income');
  });
});

describe('receipts followed by an advert (process-sms reads them like the app)', () => {
  const { body } = TRANSACTION_SAMPLES.orangeCashTopUpWithAdAr;

  it('reads the amount, type and number from the receipt, with or without a sender', () => {
    for (const sender of ['Orange Cash', undefined]) {
      const parsed = new TransactionParser().parse(body, sender);
      expect([parsed.bank, parsed.type, parsed.direction, parsed.amount, parsed.entity, parsed.skipInsert]).toEqual([
        'Orange Cash', 'Mobile Top-up', 'Out', '164.29', '01001234567', undefined,
      ]);
    }
  });

  it('keeps the advert out of the amount checks the edge function runs', () => {
    const receipt = withoutTrailingAd(body);
    expect(receipt.endsWith('رقم المعاملة 25000012345678.')).toBe(true);
    expect(isPromotionQuickFilter(receipt)).toBe(false);
    expect(unsafeAmount(receipt, 164.29)).toBeNull();
    // The balance is never the amount; the advert's 540 is gone.
    expect(movedAmount(moneyMentions(receipt))).toBeNull();
    expect(movedAmount(moneyMentions(body))?.value).toBe(540);
  });

  it('does not turn a promotion, an OTP or a decline into a receipt', () => {
    const promo = 'عرض خاص! وفّر 540 جنيه. اشترك الآن بخصم 65%';
    expect(withoutTrailingAd(promo)).toBe(promo);
    const otp = 'رمز التحقق لعملية بمبلغ 500 جنيه هو 112233.\nعرض: خصم 20% على مشترياتك';
    expect(withoutTrailingAd(otp)).toBe(otp);
    const declined = `${ARABIC_DECLINED[0]}.\nعرض مايتفوتش! وفّر 540 جنيه`;
    expect(new TransactionParser().parse(declined, 'NBE').skipInsert).toBe(true);
  });
});

describe('ledger read-time guardrails', () => {
  it('excludes declined rows from totals', () => {
    const row = tx({
      amount: 99,
      transaction_type: 'Card Purchase',
      original_message: ENGLISH_DECLINED[0],
    });
    const { transactions } = analyzeLedger([row]);
    expect(transactions[0]).toMatchObject({ is_notice: true, void_reason: 'declined' });
    expect(transactions.filter(cashFlowFilter(transactions))).toHaveLength(0);
    expect(
      adjustDailyTotals([{ date: '2026-11-20', income: 0, expense: 99, balance: -99 }], transactions),
    ).toEqual([{ date: '2026-11-20', income: 0, expense: 0, balance: 0 }]);
  });

  it('excludes both sides of a matched expense + reversal pair and keeps balance unchanged', () => {
    const expense = tx({
      date: '2026-11-18',
      time: '10:00',
      amount: 250,
      direction: 'Out',
      transaction_type: 'Card Purchase',
    });
    const reversal = tx({
      date: '2026-11-20',
      time: '14:00',
      amount: 250,
      direction: 'In',
      transaction_type: 'Reversal',
      original_message: REVERSALS[1],
    });
    const { transactions } = analyzeLedger([expense, reversal]);
    expect(transactions[0]).toMatchObject({ is_notice: true, void_reason: 'reversed' });
    expect(transactions[1]).toMatchObject({ is_notice: true, void_reason: 'reversed' });
    expect(transactions.filter(cashFlowFilter(transactions))).toHaveLength(0);

    const sameDayExpense = tx({ date: '2026-11-20', time: '09:00', amount: 250, direction: 'Out', transaction_type: 'Card Purchase' });
    const sameDayReversal = tx({ date: '2026-11-20', time: '11:00', amount: 250, direction: 'In', transaction_type: 'Reversal' });
    const paired = analyzeLedger([sameDayExpense, sameDayReversal]).transactions;
    expect(
      adjustDailyTotals([{ date: '2026-11-20', income: 250, expense: 250, balance: 0 }], paired),
    ).toEqual([{ date: '2026-11-20', income: 0, expense: 0, balance: 0 }]);
  });

  it('keeps an unmatched reversal counted', () => {
    const reversal = tx({
      date: '2026-11-20',
      amount: 250,
      direction: 'In',
      transaction_type: 'Reversal',
      original_message: REVERSALS[0],
    });
    const { transactions } = analyzeLedger([reversal]);
    expect(transactions[0].is_notice).toBe(false);
    expect(transactions[0].void_reason).toBeUndefined();
    expect(transactions.filter(cashFlowFilter(transactions))).toHaveLength(1);
  });

  it('restores voided rows when overridden to normal', () => {
    const declined = tx({
      amount: 99,
      transaction_type: 'Declined',
      original_message: ENGLISH_DECLINED[0],
    });
    const expense = tx({ date: '2026-11-19', amount: 250, direction: 'Out', transaction_type: 'Card Purchase' });
    const reversal = tx({ date: '2026-11-20', amount: 250, direction: 'In', transaction_type: 'Reversal' });

    const { transactions } = analyzeLedger([declined, expense, reversal], {
      overrides: { [declined.id]: 'normal', [expense.id]: 'normal' },
    });
    expect(transactions[0].is_notice).toBe(false);
    expect(transactions[0].void_reason).toBeUndefined();
    expect(transactions[1].is_notice).toBe(false);
    expect(transactions[1].void_reason).toBeUndefined();
    expect(transactions[2].is_notice).toBe(false);
    expect(transactions[2].void_reason).toBeUndefined();
    expect(transactions.filter(cashFlowFilter(transactions))).toHaveLength(3);
  });
});

describe('conditional warning footers', () => {
  it.each([
    'تم خصم 250.00 جم من بطاقتك. إذا لم تتم هذه العملية بمعرفتكم برجاء الاتصال 19000',
    'تم خصم 250.00 جم من بطاقتك، في حالة لم يتم تنفيذ العملية بواسطتك اتصل 19000',
    'Your card was charged EGP 99.00 at TESTSHOP. If this transaction was not approved by you, call 19000',
  ])('does not read a footer as a decline: %s', (text) => {
    expect(classifySms(text)).toBe('ok');
  });

  it('still sees a decline that comes before the footer', () => {
    expect(classifySms('تم رفض العملية بمبلغ 250 جم. إذا لم تقم بها اتصل 19000')).toBe('declined');
    expect(classifySms('Transaction of EGP 9.00 declined, if this was not you call 19000')).toBe('declined');
  });
});

describe('verifier cases: genuine receipts that mention a decline', () => {
  it.each([
    'تم خصم مبلغ 250 جنيه من حسابك. لم يتم خصم أي رسوم',
    'تم تحويل 500 جنيه بنجاح. لم يتم خصم مصاريف على هذه العملية',
    'Your card was charged EGP 250.00 at TEST MART. Declined transactions are not charged.',
    'تم خصم 250 جنيه من بطاقتك. العمليات المرفوضة لا يتم خصمها',
    'Your card was charged EGP 20. Should the payment have failed, contact us',
    'Your card was charged EGP 20. In case of rejected transactions call 19000',
    'Your card had a purchase of EGP 75 at REJECTED CAFE',
    'تم خصم قسط 900 جنيه. تجنبا لغرامة عدم كفاية الرصيد برجاء الإيداع',
    'EGP 25 debited: insufficient balance fee',
    'Purchase of EGP 100.00 at TEST MART. Transactions declined abroad? Enable international use in the app.',
    'Your account was debited EGP 300. Unless this transaction was declined by you, no action needed.',
    'تم سحب 500 جنيه من ماكينة الصراف. رفضت المشاركة؟',
    'Salary of EGP 9000 credited. A cheque that was rejected earlier has been returned to the branch.',
  ])('stays counted: %s', (text) => {
    expect(classifySms(text)).toBe('ok');
  });

  it.each([
    'Your payment of EGP 50 was not accepted',
    "We couldn't complete your payment of EGP 50",
    'Your payment of EGP 50 was unable to be completed',
    'EGP 500 DECLINE at TESTSHOP',
    'عملية شراء بمبلغ 50 جنيه غير مقبولة',
    'تم الرفض لعملية بمبلغ 50 جنيه',
    'لم تنجح عملية الدفع بمبلغ 50 جنيه',
    'فشل تنفيذ العملية بمبلغ 50 جنيه',
    'تعذر خصم مبلغ 50 جنيه',
    'لا يمكن إتمام العملية بمبلغ 50 جنيه لعدم وجود رصيد',
    'If this was you: your transaction of EGP 50 was declined',
  ])('is declined: %s', (text) => {
    expect(classifySms(text)).toBe('declined');
  });

  it.each([
    ['تم رد قيمة العملية 500 جنيه', 'refund'],
    ['تم استرداد قيمة 500 جنيه', 'refund'],
    ['EGP 500 reversal for your purchase', 'reversal'],
  ])('is money back: %s', (text, verdict) => {
    expect(classifySms(text)).toBe(verdict);
  });

  it.each([
    ['another shop', { entity: 'SHOP A' }, { entity: 'SHOP B' }],
    ['another card', { account: '****9999' }, { account: '****1234' }],
    ['a transfer when the reversal is a cash machine', { entity: 'Landlord' }, { entity: 'ATM' }],
    ['a later purchase the same day', { time: '18:00', date: '2026-11-20' }, { time: '09:00' }],
  ])('a reversal does not void %s', (_name, purchase, back) => {
    const out = tx({ date: '2026-11-19', ...purchase });
    const rev = tx({ direction: 'In', transaction_type: 'Reversal', ...back });
    expect(analyzeLedger([out, rev]).transactions.every((t) => !t.void_reason)).toBe(true);
  });
});

describe('SMS default categorizer and rule matching', () => {
  function parsedTx(over: Partial<ParsedTransaction> = {}): ParsedTransaction {
    return {
      bank: 'QNB',
      type: 'Card Purchase',
      entity: 'SHELL',
      direction: 'Out',
      amount: '10',
      account: null,
      date: null,
      time: null,
      cashFlow: 'Cash Out (-)',
      originalMessage: 'x',
      ...over,
    };
  }

  it('categorizes curated and unknown merchants accurately', () => {
    expect(getDefaultCategory('Card Purchase', 'Virgin Megastore', 'Out')).toBe('shopping');
    expect(getDefaultCategory('Card Purchase', 'Cooking Studio', 'Out')).toBe('other_expense');
    expect(getDefaultCategory('Card Purchase', 'Dominos Pizza', 'Out')).toBe('food');
  });

  it('does not treat Declined or Online Purchase as income categories', () => {
    const incomeCategories = ['salary', 'freelance', 'investment', 'other_income'];
    expect(incomeCategories).not.toContain(getDefaultCategory('Declined', 'X'));
    expect(incomeCategories).not.toContain(getDefaultCategory('Online Purchase', 'X'));
  });

  it('respects Out direction for Credit Card Purchase', () => {
    expect(getDefaultCategory('Credit Card Purchase', 'X', 'Out')).toBe('other_expense');
  });

  it('categorizes Mobile Top-up as utilities', () => {
    expect(getDefaultCategory('Mobile Top-up', null, 'Out')).toBe('utilities');
  });

  it('requires all specified rule conditions (AND matching)', () => {
    const res = categorizeParsedTransaction(parsedTx({ bank: 'QNB', entity: 'SHELL' }), [
      { bank: 'QNB', entity_pattern: 'TALABAT', category: 'food', type: 'expense' },
    ]);
    expect(res.matchedRule).toBe(false);
    expect(res.category).toBe('transport');
  });

  it('never matches a rule with no conditions', () => {
    const res = categorizeParsedTransaction(parsedTx(), [
      { category: 'entertainment', type: 'expense' },
    ]);
    expect(res.matchedRule).toBe(false);
    expect(res.category).not.toBe('entertainment');
  });

  it('skips an expense rule for an incoming transaction', () => {
    const res = categorizeParsedTransaction(
      parsedTx({ direction: 'In', type: 'Transfer In', entity: 'SHELL', cashFlow: 'Cash In (+)' }),
      [{ entity_pattern: 'SHELL', category: 'transport', type: 'expense' }],
    );
    expect(res.matchedRule).toBe(false);
    expect(res.type).toBe('income');
    expect(res.category).toBe('other_income');
  });
});
