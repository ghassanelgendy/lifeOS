import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Transaction } from '../../types/schema';
import { isTransferLike, ruleKeyFor, saveLearnedRule } from './learnRule';

type RuleRow = {
  id: string;
  user_id: string;
  entity_pattern: string;
  [key: string]: unknown;
};

type RecordedCall = {
  op: 'insert' | 'update';
  table: string;
  payload: Record<string, unknown>;
  filters: Record<string, unknown>;
};

function createFakeClient(options?: { selectError?: unknown; writeError?: unknown }) {
  const rows: RuleRow[] = [];
  const calls: RecordedCall[] = [];
  let nextId = 1;

  const from = (table: string) => ({
    select(_columns?: string) {
      const filters: Record<string, unknown> = {};
      let maxRows: number | undefined;
      const chain = {
        eq(col: string, val: unknown) {
          filters[col] = val;
          return chain;
        },
        limit(n: number) {
          maxRows = n;
          return chain;
        },
        then<TResult1 = unknown, TResult2 = never>(
          onfulfilled?:
            | ((value: { data: RuleRow[] | null; error: unknown }) => TResult1 | PromiseLike<TResult1>)
            | null,
          onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
        ) {
          const result = options?.selectError
            ? { data: null, error: options.selectError }
            : (() => {
                let matched = rows.filter((row) =>
                  Object.entries(filters).every(([k, v]) => row[k] === v),
                );
                if (maxRows !== undefined) matched = matched.slice(0, maxRows);
                return { data: matched, error: null };
              })();
          return Promise.resolve(result).then(onfulfilled, onrejected);
        },
      };
      return chain;
    },

    update(payload: Record<string, unknown>) {
      const filters: Record<string, unknown> = {};
      let executed = false;
      const chain = {
        eq(col: string, val: unknown) {
          filters[col] = val;
          return chain;
        },
        then<TResult1 = unknown, TResult2 = never>(
          onfulfilled?:
            | ((value: { data: null; error: unknown }) => TResult1 | PromiseLike<TResult1>)
            | null,
          onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
        ) {
          if (!executed) {
            executed = true;
            calls.push({ op: 'update', table, payload, filters: { ...filters } });
            if (!options?.writeError) {
              for (const row of rows) {
                if (Object.entries(filters).every(([k, v]) => row[k] === v)) {
                  Object.assign(row, payload);
                }
              }
            }
          }
          return Promise.resolve({ data: null, error: options?.writeError ?? null }).then(
            onfulfilled,
            onrejected,
          );
        },
      };
      return chain;
    },

    insert(payload: Record<string, unknown>) {
      let executed = false;
      return {
        then<TResult1 = unknown, TResult2 = never>(
          onfulfilled?:
            | ((value: { data: null; error: unknown }) => TResult1 | PromiseLike<TResult1>)
            | null,
          onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
        ) {
          if (!executed) {
            executed = true;
            calls.push({ op: 'insert', table, payload, filters: {} });
            if (!options?.writeError) {
              rows.push({
                id: `rule-${nextId++}`,
                user_id: String(payload.user_id ?? ''),
                entity_pattern: String(payload.entity_pattern ?? ''),
                ...payload,
              });
            }
          }
          return Promise.resolve({ data: null, error: options?.writeError ?? null }).then(
            onfulfilled,
            onrejected,
          );
        },
      };
    },
  });

  return {
    client: { from } as unknown as Pick<SupabaseClient, 'from'>,
    rows,
    calls,
  };
}

let seq = 0;
function tx(over: Partial<Transaction> = {}): Transaction {
  return {
    id: `tx-${++seq}`,
    type: 'expense',
    category: 'other_expense',
    amount: 120,
    date: '2026-11-20',
    is_recurring: false,
    source: 'sms',
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-20T10:00:00.000Z',
    ...over,
  };
}

describe('ruleKeyFor and isTransferLike', () => {
  it('picks trimmed entity first, then description only for api rows', () => {
    expect(ruleKeyFor({ entity: '  Carrefour 12  ', description: 'desc', source: 'sms' })).toBe('Carrefour 12');
    expect(ruleKeyFor({ entity: '   ', description: '  Breadfast  ', source: 'api' })).toBe('Breadfast');
    expect(ruleKeyFor({ entity: null, description: 'x', source: 'sms' })).toBeNull();
    expect(ruleKeyFor({ entity: null, description: '   ', source: 'api' })).toBeNull();
  });

  it('detects IPN, transfer, and User-prefixed rows as transfer-like', () => {
    expect(isTransferLike({ transaction_type: 'IPN Out' })).toBe(true);
    expect(isTransferLike({ transaction_type: 'Bank Transfer' })).toBe(true);
    expect(isTransferLike({ category: 'ipn' })).toBe(true);
    expect(isTransferLike({ entity: 'User 12345' })).toBe(true);
    expect(isTransferLike({ transaction_type: 'Card Purchase', category: 'food', entity: 'Carrefour 12' })).toBe(
      false,
    );
  });
});

describe('saveLearnedRule', () => {
  it('inserts the first time a merchant category is corrected', async () => {
    const { client, calls, rows } = createFakeClient();
    const res = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: 'Starbucks', category: 'other_expense' }),
      { category: 'food' },
    );

    expect(res).not.toBeNull();
    expect(new RegExp(res!.pattern, 'i').test('Starbucks')).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].op).toBe('insert');
    expect(calls[0].table).toBe('transaction_rules');
    expect(calls[0].payload).toMatchObject({
      user_id: 'user-1',
      entity_pattern: res!.pattern,
      category: 'food',
      type: 'expense',
      priority: 100,
      is_active: true,
      notes: 'Learned from a manual correction',
    });
    expect(typeof calls[0].payload.updated_at).toBe('string');
    expect(rows).toHaveLength(1);
  });

  it('updates (not inserts) the second time for the same merchant', async () => {
    const { client, calls, rows } = createFakeClient();
    const first = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: 'Starbucks', category: 'other_expense' }),
      { category: 'food' },
    );
    const second = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: 'Starbucks', category: 'food' }),
      { category: 'entertainment' },
    );

    expect(second).toEqual(first);
    expect(calls.map((c) => c.op)).toEqual(['insert', 'update']);
    expect(calls[1].filters).toEqual({ id: 'rule-1', user_id: 'user-1' });
    expect(calls[1].payload).toMatchObject({ category: 'entertainment', type: 'expense' });
    expect(rows).toHaveLength(1);
    expect(rows[0].category).toBe('entertainment');
  });

  it('updates (not inserts) for another branch number of the same merchant', async () => {
    const { client, calls, rows } = createFakeClient();
    const first = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: 'Carrefour 12', category: 'other_expense' }),
      { category: 'food' },
    );
    const second = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: 'Carrefour 40', category: 'food' }),
      { category: 'shopping' },
    );

    expect(first).not.toBeNull();
    expect(second).toEqual(first);
    expect(calls.map((c) => c.op)).toEqual(['insert', 'update']);
    expect(calls[1].filters).toEqual({ id: 'rule-1', user_id: 'user-1' });
    expect(calls[1].payload).toMatchObject({ category: 'shopping' });
    expect(rows).toHaveLength(1);
  });

  it('does nothing for entity ATM', async () => {
    const { client, calls } = createFakeClient();
    const res = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: 'ATM', category: 'other_expense' }),
      { category: 'food' },
    );

    expect(res).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('does nothing for an SMS row without entity', async () => {
    const { client, calls } = createFakeClient();
    const res = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: undefined, source: 'sms', description: 'x', category: 'other_expense' }),
      { category: 'food' },
    );

    expect(res).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('learns from description when source is api', async () => {
    const { client, calls } = createFakeClient();
    const res = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: undefined, source: 'api', description: 'Breadfast', category: 'other_expense' }),
      { category: 'food' },
    );

    expect(res).not.toBeNull();
    expect(new RegExp(res!.pattern, 'i').test('Breadfast')).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0].op).toBe('insert');
    expect(calls[0].payload).toMatchObject({
      user_id: 'user-1',
      entity_pattern: res!.pattern,
      category: 'food',
    });
  });

  it('does nothing for description Quick expense', async () => {
    const { client, calls } = createFakeClient();
    const res = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: undefined, source: 'api', description: 'Quick expense', category: 'other_expense' }),
      { category: 'food' },
    );

    expect(res).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('throws when the select returns an error', async () => {
    const selectError = new Error('select failed');
    const { client, calls } = createFakeClient({ selectError });

    await expect(
      saveLearnedRule(
        client,
        'user-1',
        tx({ entity: 'Starbucks', category: 'other_expense' }),
        { category: 'food' },
      ),
    ).rejects.toBe(selectError);
    expect(calls).toHaveLength(0);
  });

  it('uses an exact pattern for an IPN transfer row', async () => {
    const { client, calls } = createFakeClient();
    const res = await saveLearnedRule(
      client,
      'user-1',
      tx({ entity: 'Ahmed Ali 12', transaction_type: 'IPN Out', category: 'ipn' }),
      { category: 'food' },
    );

    expect(res).toEqual({ pattern: '^Ahmed Ali 12$' });
    expect(calls).toHaveLength(1);
    expect(calls[0].op).toBe('insert');
    expect(calls[0].payload).toMatchObject({
      user_id: 'user-1',
      entity_pattern: '^Ahmed Ali 12$',
      category: 'food',
    });
  });
});
