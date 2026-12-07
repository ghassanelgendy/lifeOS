import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { merchantRulePattern } from '../../../supabase/functions/_shared/merchants.ts';
import type { TransactionRule } from '../../../supabase/functions/_shared/smsParsing.ts';
import {
  RECAT_COLUMNS,
  applyCategories,
  correctionMatch,
  fetchRecatHistory,
  isDefaultCategory,
  isRecategorizable,
  matchingPast,
  reverseChanges,
  ruleLabelName,
  suggestRecategorizations,
  type CategoryChange,
  type RecatRow,
} from './recategorize';

function makeRow(overrides: Partial<RecatRow> & { id: string }): RecatRow {
  return {
    type: 'expense',
    category: 'other_expense',
    date: '2026-01-15',
    amount: 100,
    ...overrides,
  };
}

interface RecordedUpdate {
  table: string;
  payload: Record<string, unknown>;
  inCol?: string;
  inValues?: string[];
  eqFilters: Array<[string, unknown]>;
  selectArg?: string;
}

function makeApplyClient(
  handler: (
    callIndex: number,
    rec: RecordedUpdate,
  ) => Promise<{ data: Array<{ id: string }> | null; error: unknown }>,
) {
  const calls: RecordedUpdate[] = [];
  const client = {
    from(table: string) {
      return {
        update(payload: Record<string, unknown>) {
          const rec: RecordedUpdate = { table, payload, eqFilters: [] };
          const chain = {
            in(col: string, values: string[]) {
              rec.inCol = col;
              rec.inValues = values;
              return chain;
            },
            eq(col: string, val: unknown) {
              rec.eqFilters.push([col, val]);
              return chain;
            },
            select(arg: string) {
              rec.selectArg = arg;
              const callIndex = calls.length;
              calls.push(rec);
              return handler(callIndex, rec);
            },
          };
          return chain;
        },
      };
    },
  } as unknown as Pick<SupabaseClient, 'from'>;

  return { client, calls };
}

interface RecordedSelect {
  table: string;
  selectArg?: string;
  eqFilters: Array<[string, unknown]>;
  orders: Array<[string, { ascending?: boolean } | undefined]>;
  rangeArgs?: [number, number];
}

function makeHistoryClient(
  handler: (
    callIndex: number,
    rec: RecordedSelect,
  ) => Promise<{ data: RecatRow[] | null; error: unknown }>,
) {
  const calls: RecordedSelect[] = [];
  const client = {
    from(table: string) {
      return {
        select(arg: string) {
          const rec: RecordedSelect = { table, selectArg: arg, eqFilters: [], orders: [] };
          const chain = {
            eq(col: string, val: unknown) {
              rec.eqFilters.push([col, val]);
              return chain;
            },
            order(col: string, opts?: { ascending?: boolean }) {
              rec.orders.push([col, opts]);
              return chain;
            },
            range(from: number, to: number) {
              rec.rangeArgs = [from, to];
              const callIndex = calls.length;
              calls.push(rec);
              return handler(callIndex, rec);
            },
          };
          return chain;
        },
      };
    },
  } as unknown as Pick<SupabaseClient, 'from'>;

  return { client, calls };
}

describe('isRecategorizable & isDefaultCategory', () => {
  it('excludes transfers, correction transactions, and quick expenses', () => {
    expect(isRecategorizable(makeRow({ id: '1', entity: 'Carrefour' }))).toBe(true);
    expect(isRecategorizable(makeRow({ id: '2', transaction_type: 'IPN Out', entity: 'Carrefour' }))).toBe(false);
    expect(isRecategorizable(makeRow({ id: '3', category: 'ipn', entity: 'Carrefour' }))).toBe(false);
    expect(isRecategorizable(makeRow({ id: '4', entity: 'User 1234' }))).toBe(false);
    expect(isRecategorizable(makeRow({ id: '5', transaction_type: '  Correction Transaction ' }))).toBe(false);
    expect(isRecategorizable(makeRow({ id: '6', description: 'correction transaction' }))).toBe(false);
    expect(isRecategorizable(makeRow({ id: '7', entity: 'Quick Expense' }))).toBe(false);
    expect(isRecategorizable(makeRow({ id: '8', source: 'api', description: ' quick expense ' }))).toBe(false);
  });

  it('identifies default categories', () => {
    expect(isDefaultCategory('other_expense')).toBe(true);
    expect(isDefaultCategory('other_income')).toBe(true);
    expect(isDefaultCategory('food')).toBe(false);
    expect(isDefaultCategory('salary')).toBe(false);
  });
});

describe('matchingPast', () => {
  it('matches merchantRulePattern("CARREFOUR 0123") accurately and skips excluded rows', () => {
    const pattern = merchantRulePattern('CARREFOUR 0123');
    expect(pattern).not.toBeNull();

    const rows: RecatRow[] = [
      makeRow({ id: 'match', entity: 'Carrefour 456', type: 'expense', category: 'other_expense' }),
      makeRow({ id: 'pharmacy', entity: 'Carrefour Pharmacy', type: 'expense', category: 'other_expense' }),
      makeRow({
        id: 'transfer-type',
        entity: 'Carrefour 789',
        type: 'expense',
        category: 'other_expense',
        transaction_type: 'IPN Out',
      }),
      makeRow({
        id: 'transfer-cat',
        entity: 'Carrefour 111',
        type: 'expense',
        category: 'ipn',
      }),
      makeRow({ id: 'other-type', entity: 'Carrefour 456', type: 'income', category: 'other_income' }),
      makeRow({ id: 'already-correct', entity: 'Carrefour 456', type: 'expense', category: 'food' }),
      makeRow({
        id: 'correction',
        entity: 'Carrefour 456',
        type: 'expense',
        category: 'other_expense',
        description: 'Correction Transaction',
      }),
    ];

    expect(matchingPast(rows, pattern!, 'expense', 'food')).toEqual(['match']);
  });

  it('returns empty array for invalid regex patterns', () => {
    const rows = [makeRow({ id: '1', entity: 'Carrefour 456' })];
    expect(matchingPast(rows, '[unterminated', 'expense', 'food')).toEqual([]);
  });
});

describe('suggestRecategorizations', () => {
  it('suggests merchant categories, fixes expense income categories, and ignores income rows for merchant lookup', () => {
    const rows: RecatRow[] = [
      makeRow({ id: 'talabat-exp', entity: 'TALABAT', type: 'expense', category: 'other_expense' }),
      makeRow({
        id: 'virgin-exp-inc-cat',
        entity: 'VIRGIN MEGASTORE',
        type: 'expense',
        category: 'other_income',
      }),
      makeRow({
        id: 'unknown-exp-inc-cat',
        entity: 'UNLISTED VENDOR 99',
        type: 'expense',
        category: 'other_income',
      }),
      makeRow({
        id: 'nokey-exp-inc-cat',
        entity: null,
        type: 'expense',
        category: 'other_income',
      }),
      makeRow({
        id: 'talabat-income',
        entity: 'TALABAT',
        type: 'income',
        category: 'other_income',
      }),
      makeRow({
        id: 'already-food',
        entity: 'VIRGIN MEGASTORE',
        type: 'expense',
        category: 'food',
      }),
    ];

    const suggestions = suggestRecategorizations(rows, []);
    expect(suggestions).toEqual([
      { id: 'talabat-exp', from: 'other_expense', to: 'food', confidence: 0.95, source: 'merchant' },
      { id: 'virgin-exp-inc-cat', from: 'other_income', to: 'shopping', confidence: 0.95, source: 'merchant' },
      { id: 'unknown-exp-inc-cat', from: 'other_income', to: 'other_expense', confidence: 0.5, source: 'repair' },
      { id: 'nokey-exp-inc-cat', from: 'other_income', to: 'other_expense', confidence: 0.5, source: 'repair' },
    ]);
  });

  it('prefers matching user rule over merchant knowledge and ignores rules with bank or transaction_type', () => {
    const rows: RecatRow[] = [
      makeRow({ id: 'talabat-exp', entity: 'TALABAT', type: 'expense', category: 'other_expense' }),
      makeRow({ id: 'already-food', entity: 'TALABAT', type: 'expense', category: 'food' }),
    ];

    const ruleWins: TransactionRule[] = [
      { entity_pattern: '^talabat$', type: 'expense', category: 'entertainment' },
    ];
    expect(suggestRecategorizations(rows, ruleWins)).toEqual([
      { id: 'talabat-exp', from: 'other_expense', to: 'entertainment', confidence: 1, source: 'rule' },
    ]);

    const bankRuleIgnored: TransactionRule[] = [
      { entity_pattern: '^talabat$', type: 'expense', bank: 'QNB', category: 'entertainment' },
      {
        entity_pattern: '^talabat$',
        type: 'expense',
        transaction_type: 'Card Purchase',
        category: 'shopping',
      },
    ];
    expect(suggestRecategorizations(rows, bankRuleIgnored)).toEqual([
      { id: 'talabat-exp', from: 'other_expense', to: 'food', confidence: 0.95, source: 'merchant' },
    ]);
  });
});

describe('correctionMatch', () => {
  const prev = makeRow({ id: '1', entity: 'Carrefour 12' });

  it('offers past rows of the same merchant after a category change', () => {
    const match = correctionMatch(prev, { category: 'food' })!;
    expect(match).toMatchObject({ type: 'expense', category: 'food' });
    expect(matchingPast([makeRow({ id: '2', entity: 'Carrefour 40' })], match.pattern, match.type, match.category)).toEqual(['2']);
  });

  it('offers nothing for unchanged categories, transfers, quick expenses or rows without a merchant', () => {
    expect(correctionMatch(prev, { category: 'other_expense' })).toBeNull();
    expect(correctionMatch(prev, { category: 'ipn' })).toBeNull();
    expect(correctionMatch({ ...prev, transaction_type: 'IPN Out' }, { category: 'food' })).toBeNull();
    expect(correctionMatch({ ...prev, entity: 'Quick expense' }, { category: 'food' })).toBeNull();
    expect(correctionMatch({ ...prev, entity: null }, { category: 'food' })).toBeNull();
    expect(correctionMatch({ ...prev, entity: 'ATM' }, { category: 'food' })).toBeNull();
  });
});

describe('applyCategories & reverseChanges', () => {
  it('chunks 250 same-(from,to) changes into 3 update calls with user_id and category guards', async () => {
    const changes: CategoryChange[] = Array.from({ length: 250 }, (_, idx) => ({
      id: `tx-${idx + 1}`,
      from: 'other_expense',
      to: 'food',
    }));

    const { client, calls } = makeApplyClient(async (_callIndex, rec) => ({
      data: (rec.inValues ?? []).map((id) => ({ id })),
      error: null,
    }));

    const result = await applyCategories(client, 'user-1', changes);

    expect(calls).toHaveLength(3);
    expect(calls.map((c) => c.inValues?.length)).toEqual([100, 100, 50]);
    for (const call of calls) {
      expect(call.table).toBe('transactions');
      expect(call.payload).toEqual({ category: 'food' });
      expect(call.inCol).toBe('id');
      expect(call.eqFilters).toEqual([
        ['user_id', 'user-1'],
        ['category', 'other_expense'],
      ]);
      expect(call.selectArg).toBe('id');
    }
    expect(result.applied).toHaveLength(250);
    expect(result.skipped).toHaveLength(0);
    expect(result.failed).toHaveLength(0);
  });

  it('puts failing chunks into failed, missing returned ids into skipped, drops no-ops, and continues', async () => {
    const changes: CategoryChange[] = [
      ...Array.from({ length: 100 }, (_, idx) => ({
        id: `chunk1-${idx}`,
        from: 'other_expense',
        to: 'food',
      })),
      { id: 'chunk2-applied', from: 'other_expense', to: 'food' },
      { id: 'chunk2-skipped', from: 'other_expense', to: 'food' },
      { id: 'chunk3-throws', from: 'other_income', to: 'shopping' },
      { id: 'noop', from: 'food', to: 'food' },
    ];

    const { client, calls } = makeApplyClient(async (callIndex) => {
      if (callIndex === 0) {
        return { data: null, error: { message: 'db error' } };
      }
      if (callIndex === 1) {
        return { data: [{ id: 'chunk2-applied' }], error: null };
      }
      throw new Error('network failure');
    });

    const result = await applyCategories(client, 'user-42', changes);

    expect(calls).toHaveLength(3);
    expect(result.applied).toEqual([{ id: 'chunk2-applied', from: 'other_expense', to: 'food' }]);
    expect(result.skipped).toEqual([{ id: 'chunk2-skipped', from: 'other_expense', to: 'food' }]);
    expect(result.failed).toHaveLength(101);
    expect(result.failed[0].id).toBe('chunk1-0');
    expect(result.failed[100].id).toBe('chunk3-throws');
  });

  it('reverseChanges swaps from and to without mutating input', () => {
    const original: CategoryChange[] = [
      { id: '1', from: 'other_expense', to: 'food' },
      { id: '2', from: 'other_income', to: 'shopping' },
    ];
    const reversed = reverseChanges(original);

    expect(reversed).toEqual([
      { id: '1', from: 'food', to: 'other_expense' },
      { id: '2', from: 'shopping', to: 'other_income' },
    ]);
    expect(original[0]).toEqual({ id: '1', from: 'other_expense', to: 'food' });
  });
});

describe('fetchRecatHistory', () => {
  it('pages 1000 rows then 5 rows to return 1005 rows without selecting raw_sms', async () => {
    expect(RECAT_COLUMNS).not.toContain('raw_sms');

    const page1: RecatRow[] = Array.from({ length: 1000 }, (_, idx) =>
      makeRow({ id: `p1-${idx}` }),
    );
    const page2: RecatRow[] = Array.from({ length: 5 }, (_, idx) =>
      makeRow({ id: `p2-${idx}` }),
    );

    const { client, calls } = makeHistoryClient(async (callIndex) => ({
      data: callIndex === 0 ? page1 : page2,
      error: null,
    }));

    const rows = await fetchRecatHistory(client, 'user-9');

    expect(rows).toHaveLength(1005);
    expect(rows[0].id).toBe('p1-0');
    expect(rows[1004].id).toBe('p2-4');
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual({
      table: 'transactions',
      selectArg: RECAT_COLUMNS,
      eqFilters: [['user_id', 'user-9']],
      orders: [
        ['date', { ascending: false }],
        ['id', { ascending: true }],
      ],
      rangeArgs: [0, 999],
    });
    expect(calls[1].rangeArgs).toEqual([1000, 1999]);
  });

  it('throws when supabase returns an error', async () => {
    const err = new Error('query failed');
    const { client } = makeHistoryClient(async () => ({ data: null, error: err }));

    await expect(fetchRecatHistory(client, 'user-9')).rejects.toBe(err);
  });
});

describe('suggestions from the user\'s own labels', () => {
  const labelled: RecatRow[] = [
    makeRow({ id: 'a', entity: 'Zooba Downtown', category: 'food' }),
    makeRow({ id: 'b', entity: 'Zooba Maadi', category: 'food' }),
    makeRow({ id: 'new', entity: 'Zooba Zayed', category: 'other_expense' }),
  ];

  it('guesses an unlisted merchant from two labelled ones', () => {
    expect(suggestRecategorizations(labelled, [])).toEqual([
      { id: 'new', from: 'other_expense', to: 'food', confidence: 0.65, source: 'history' },
    ]);
  });

  it('learns from rules too, and never from income or transfers', () => {
    const target = [makeRow({ id: 'new', entity: 'Zooba Zayed' })];
    const rules: TransactionRule[] = [
      { entity_pattern: merchantRulePattern('Zooba Downtown')!, type: 'expense', category: 'food' },
      { entity_pattern: merchantRulePattern('Zooba Maadi 12')!, type: 'expense', category: 'food' },
    ];
    expect(suggestRecategorizations(target, rules)[0]?.to).toBe('food');
    const unusable = [
      makeRow({ id: 'i1', entity: 'Zooba Downtown', category: 'salary', type: 'income' }),
      makeRow({ id: 'i2', entity: 'Zooba Maadi', category: 'food', transaction_type: 'IPN Out' }),
    ];
    expect(suggestRecategorizations([...unusable, ...target], [])).toEqual([]);
  });

  it('reads the words of learned and old exact rules but skips hand-written expressions', () => {
    expect(ruleLabelName(merchantRulePattern('CARREFOUR MAADI 0123')!)).toBe('CARREFOUR MAADI');
    expect(ruleLabelName('^Abou Tarek$')).toBe('Abou Tarek');
    expect(ruleLabelName(merchantRulePattern('User 1234')!)).toBe('User 1234');
    expect(ruleLabelName('uber|careem')).toBeNull();
    expect(ruleLabelName('shop.*')).toBeNull();
  });
});
