import { describe, expect, it } from 'vitest';
import type { Transaction } from '../../types/schema';
import { computeFee, DEFAULT_FEE_RULES, flowAmount, type FeeRule } from './fees';

const tx = (over: Partial<Transaction>): Transaction =>
  ({ id: '1', type: 'expense', category: 'other', amount: 1000, date: '2026-12-01', is_recurring: false, created_at: '', updated_at: '', direction: 'Out', transaction_type: 'IPN Transfer', ...over }) as Transaction;

describe('computeFee', () => {
  it('charges 0.1% on an InstaPay transfer', () => expect(computeFee(tx({}), DEFAULT_FEE_RULES)).toBe(1));
  it('applies the minimum and the maximum', () => {
    expect(computeFee(tx({ amount: 100 }), DEFAULT_FEE_RULES)).toBe(0.5);
    expect(computeFee(tx({ amount: 100000 }), DEFAULT_FEE_RULES)).toBe(20);
  });
  it('charges nothing on income, notices, transfers to oneself or other types', () => {
    expect(computeFee(tx({ direction: 'In', type: 'income' }), DEFAULT_FEE_RULES)).toBe(0);
    expect(computeFee(tx({ is_notice: true }), DEFAULT_FEE_RULES)).toBe(0);
    expect(computeFee(tx({ is_self_transfer: true }), DEFAULT_FEE_RULES)).toBe(0);
    expect(computeFee(tx({ transaction_type: 'POS Purchase' }), DEFAULT_FEE_RULES)).toBe(0);
    expect(computeFee(tx({ transaction_type: 'Bank Fees' }), [{ ...DEFAULT_FEE_RULES[0], match: '' }])).toBe(0);
  });
  it('prefers the more specific rule and ignores disabled ones', () => {
    const rules: FeeRule[] = [
      ...DEFAULT_FEE_RULES,
      { id: 'b', label: 'CIB', bank: 'CIB', match: 'instapay|ipn', percent: 0, flat: 3, min: 0, max: 0, enabled: true },
    ];
    expect(computeFee(tx({ bank: 'CIB' }), rules)).toBe(3);
    expect(computeFee(tx({ bank: 'NBE' }), rules)).toBe(1);
    expect(computeFee(tx({ bank: 'CIB' }), rules.map((r) => ({ ...r, enabled: r.id !== 'b' })))).toBe(1);
  });
  it('adds the fee to what leaves the account', () => expect(flowAmount({ amount: 1000, fee: 1 })).toBe(1001));
});
