import { describe, expect, it } from 'vitest';
import { brandOnlyCategory, findExpenseRule } from '../../../supabase/functions/_shared/quickCategory.ts';

const valid = new Set(['food', 'shopping', 'transport', 'other_income']);

describe('quick-expense categorisation', () => {
  it('skips AI only when the whole description is a brand', () => {
    expect(brandOnlyCategory('Talabat')).toBe('food');
    expect(brandOnlyCategory('Talabat 120')).toBe('food');
    expect(brandOnlyCategory('uber')).toBe('transport');
    for (const text of ['lunch at noon', 'orange juice', 'gift for Raya', 'كريم', 'Quick expense', '']) {
      expect(brandOnlyCategory(text)).toBeNull();
    }
  });

  it('uses only plain expense rules', () => {
    const base = { entity_pattern: 'coffee', category: 'food' };
    expect(findExpenseRule([{ ...base, type: 'income' }], 'coffee', valid)).toBeNull();
    expect(findExpenseRule([{ ...base, type: 'expense', bank: 'QNB' }], 'coffee', valid)).toBeNull();
    expect(findExpenseRule([{ ...base, type: 'expense', transaction_type: 'IPN Out' }], 'coffee', valid)).toBeNull();
    expect(findExpenseRule([{ ...base, entity_pattern: '(' }, { ...base, type: 'expense' }], 'Coffee', valid)?.category).toBe('food');
  });
});
