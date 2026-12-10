import { describe, expect, it } from 'vitest';
import { isNonTransactionNotice, isPromotionalMessage } from '../../../supabase/functions/_shared/banks.ts';

describe('promotional texts', () => {
  it('ignores a shop sale that quotes an amount', () => {
    const sms = 'SKECHERS WHITE FRIDAY - LAST DAY!\nBUY 2+ GET 40% OFF\nPlus EGP 1,000 Gift Voucher\nValid @ SKECHERS STORES';
    expect(isPromotionalMessage(sms)).toBe(true);
    expect(isNonTransactionNotice(sms)).toBe(true);
  });

  it('keeps real card receipts', () => {
    const sms = 'Your Debit Card **7893 had a Successful transaction of EGP 5.00 @Uber, your available bal.EGP6674.70';
    expect(isNonTransactionNotice(sms)).toBe(false);
  });
});
