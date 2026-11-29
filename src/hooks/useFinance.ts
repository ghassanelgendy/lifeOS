import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { addToOfflineQueue, isOnline } from '../lib/offlineSync';
import type { Transaction, CreateInput, UpdateInput } from '../types/schema';
import { round1 } from '../lib/utils';
import { useAuth } from './useAuth';
import { idbSaveTransactions, idbGetTransactions } from '../db/indexedDb';
import { trackTransactionLogged } from '../lib/gtag';
import { ensureUserBankRegistered } from './useUserBanks';
import type { ExistingSmsRow } from '../lib/androidSms/dedup';
import { recordSmsCorrection } from '../lib/smsModel/learning';
import type { SmsTransactionInsert } from '../lib/androidSms/ingest';
import type { TransactionRule } from '../../supabase/functions/_shared/smsParsing.ts';

const TRANSACTIONS_KEY = ['transactions'];

function inferCashDirection(t: Pick<Transaction, 'direction' | 'type'>): 'In' | 'Out' | null {
  if (t.direction === 'In' || t.direction === 'Out') return t.direction;
  if (t.type === 'income') return 'In';
  if (t.type === 'expense') return 'Out';
  return null;
}

function isCashIn(t: Pick<Transaction, 'direction' | 'type'>): boolean {
  return inferCashDirection(t) === 'In';
}

function isCashOut(t: Pick<Transaction, 'direction' | 'type'>): boolean {
  return inferCashDirection(t) === 'Out';
}

function transactionsKey(userId: string | undefined) {
  return [...TRANSACTIONS_KEY, userId] as const;
}

/** Invalidate transactions queries when the table changes or when the app becomes visible (so expenses update). */
export function useTransactionsRealtime() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase
      .channel('transactions-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        () => {
          queryClient.invalidateQueries({ queryKey: TRANSACTIONS_KEY });
          queryClient.invalidateQueries({ queryKey: ['user_banks'] });
        }
      )
      .subscribe();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        queryClient.invalidateQueries({ queryKey: TRANSACTIONS_KEY });
        queryClient.invalidateQueries({ queryKey: ['user_banks'] });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      supabase.removeChannel(channel);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id, queryClient]);
}


// Safety: if RLS is not enabled, the API can return other users' rows. Filter to current user and warn.
function filterToCurrentUser<T extends { user_id?: string | null }>(
  data: T[],
  currentUserId: string,
  _entityName: string
): T[] {
  const own = data.filter((row) => row.user_id == null || row.user_id === currentUserId);
  if (own.length !== data.length) {
  }
  return own;
}

// Transactions
export function useTransactions() {
  const { user } = useAuth();
  const key = transactionsKey(user?.id);
  const userId = user?.id;
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      try {
        const q = supabase
          .from('transactions')
          .select('*')
          .order('date', { ascending: false })
          .order('created_at', { ascending: false });
        if (userId) q.eq('user_id', userId);
        const { data, error } = await q;
        if (error) throw error;
        const list = (data ?? []) as (Transaction & { user_id?: string | null })[];
        const own = userId ? (filterToCurrentUser(list, userId, 'transactions') as Transaction[]) : (list as Transaction[]);
        void idbSaveTransactions(own);
        return own;
      } catch {
        // Offline fallback: load from IndexedDB snapshot.
        const local = await idbGetTransactions();
        return local as Transaction[];
      }
    },
    enabled: !!user?.id,
  });
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = transactionsKey(user?.id);

  return useMutation({
    mutationFn: async (input: CreateInput<Transaction>) => {
      const now = new Date();
      const threeMinutesAgo = new Date(now.getTime() - 3 * 60 * 1000);
      const existingList = (queryClient.getQueryData(key) as Transaction[] | undefined) ?? [];

      // Corrections are reconciliation adjustments; allow repeated application even if
      // the amount/direction matches a recent transaction.
      const isCorrection =
        input.description === 'Correction Transaction' || input.transaction_type === 'Correction Transaction';

      // 3‑minute dedup: same amount + same direction within the last 3 minutes.
      const isDuplicate = !isCorrection
        ? existingList.some((t) => {
            if (!t.created_at) return false;
            const createdAt = new Date(t.created_at);
            return (
              createdAt >= threeMinutesAgo &&
              createdAt <= now &&
              Number(t.amount) === Number(input.amount) &&
              t.direction === input.direction
            );
          })
        : false;

      if (isDuplicate) {
        // Ignore duplicate; return a no-op result.
        return Promise.resolve(undefined as unknown as Transaction);
      }

      if (!isOnline()) {
        addToOfflineQueue({ entity: 'transactions', op: 'create', payload: input as Record<string, unknown> });
        const nowIso = now.toISOString();
        const optimistic: Transaction = {
          ...input,
          id: `offline-tx-${Date.now()}`,
          created_at: nowIso,
          updated_at: nowIso,
        } as Transaction;
        const prev = (queryClient.getQueryData(key) as Transaction[] | undefined) ?? [];
        const next = [optimistic, ...prev];
        queryClient.setQueryData(key, next);
        void idbSaveTransactions(next);
        trackTransactionLogged({ type: input.type as any, category: input.category || undefined, amount: Number(input.amount) });
        return optimistic;
      }

      const { data, error } = await supabase.from('transactions').insert(input).select().single();
      if (error) throw error;
      const created = data as Transaction;
      if (created.bank) {
        void ensureUserBankRegistered(created.bank).then((inserted) => {
          if (inserted) queryClient.invalidateQueries({ queryKey: ['user_banks', user?.id] });
        });
      }
      const prev = (queryClient.getQueryData(key) as Transaction[] | undefined) ?? [];
      const next = [created, ...prev];
      queryClient.setQueryData(key, next);
      void idbSaveTransactions(next);
      trackTransactionLogged({ type: created.type as any, category: created.category || undefined, amount: Number(created.amount) });
      return created;
    },
    onSuccess: () => {
      if (isOnline()) queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

/** What on-device SMS import needs before inserting: rows to dedup against and the user's rules. */
export async function fetchSmsImportContext(userId: string, from: string, to: string) {
  const [existing, rules] = await Promise.all([
    supabase
      .from('transactions')
      .select('amount,date,time,type,direction,account,source,processing_notes')
      .eq('user_id', userId)
      .gte('date', from)
      .lte('date', to),
    supabase
      .from('transaction_rules')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('priority', { ascending: false }),
  ]);
  // Without the existing rows we can't dedup, so fail and retry later.
  if (existing.error) throw existing.error;
  if (rules.error) throw rules.error;
  return {
    existing: (existing.data ?? []) as ExistingSmsRow[],
    rules: (rules.data ?? []) as TransactionRule[],
  };
}

/** Saved SMS texts and their labels, for the on-device model to learn from. Fetched once per phone. */
export async function fetchSmsHistory(userId: string) {
  const { data, error } = await supabase
    .from('transactions')
    .select('raw_sms,sender,direction,category')
    .eq('user_id', userId)
    .not('raw_sms', 'is', null)
    .order('date', { ascending: false })
    .limit(600);
  if (error) throw error;
  return data ?? [];
}

/**
 * Batch insert for transactions parsed from bank SMS on the device. Unlike useCreateTransaction
 * there is no "same amount within 3 minutes" guard (callers dedup per message, and a backfill
 * legitimately repeats amounts) and the list is invalidated once per batch.
 */
export function useImportSmsTransactions() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = transactionsKey(user?.id);

  return useMutation({
    mutationFn: async (rows: SmsTransactionInsert[]) => {
      const { error } = await supabase.from('transactions').insert(rows);
      if (error) throw error;
      for (const row of rows) {
        trackTransactionLogged({ type: row.type, category: row.category, amount: row.amount });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** When a user manually recategorizes a transaction, remember it: upsert a transaction_rule
 * keyed on the merchant/entity so future SMS/cash transactions from the same merchant are
 * categorized correctly without waiting on (or ever needing) an AI call. Fire-and-forget —
 * never blocks or fails the actual transaction update. */
async function learnCategoryFromCorrection(
  userId: string,
  prev: Transaction | undefined,
  data: UpdateInput<Transaction>
): Promise<void> {
  if (!prev || !data.category || data.category === prev.category) return;
  const key = (prev.entity || prev.description || '').trim();
  if (!key) return;
  try {
    await supabase.from('transaction_rules').upsert(
      {
        user_id: userId,
        entity_pattern: `^${escapeRegExp(key)}$`,
        category: data.category,
        type: data.type ?? prev.type,
        priority: 100,
        is_active: true,
        notes: 'Learned from a manual correction',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,entity_pattern' }
    );
  } catch (err) {
    console.warn('[useUpdateTransaction] Failed to learn rule from correction:', err);
  }
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = transactionsKey(user?.id);

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateInput<Transaction> }) => {
      const prev = (queryClient.getQueryData(key) as Transaction[] | undefined)?.find((t) => t.id === id);
      if (user?.id) {
        void learnCategoryFromCorrection(user.id, prev, data);
        recordSmsCorrection(user.id, prev, data);
      }

      if (!isOnline()) {
        addToOfflineQueue({ entity: 'transactions', op: 'update', id, payload: data as Record<string, unknown> });
        queryClient.setQueryData(key, (old: Transaction[] | undefined) =>
          (old ?? []).map((t) => (t.id === id ? { ...t, ...data } : t))
        );
        return { ...prev, ...data, id } as Transaction;
      }
      const upd = supabase.from('transactions').update(data).eq('id', id);
      if (user?.id) upd.eq('user_id', user.id);
      const { data: updated, error } = await upd.select().single();
      if (error) throw error;
      const updatedTx = updated as Transaction;
      if (updatedTx.bank) {
        void ensureUserBankRegistered(updatedTx.bank).then((inserted) => {
          if (inserted) queryClient.invalidateQueries({ queryKey: ['user_banks', user?.id] });
        });
      }
      return updatedTx;
    },
    onSuccess: () => {
      if (isOnline()) queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = transactionsKey(user?.id);

  return useMutation({
    mutationFn: async (id: string) => {
      const removed = (queryClient.getQueryData(key) as Transaction[] | undefined)?.find((t) => t.id === id);
      if (user?.id) recordSmsCorrection(user.id, removed, null);
      if (!isOnline()) {
        addToOfflineQueue({ entity: 'transactions', op: 'delete', id });
        queryClient.setQueryData(key, (old: Transaction[] | undefined) => (old ?? []).filter((t) => t.id !== id));
        return true;
      }
      const del = supabase.from('transactions').delete().eq('id', id);
      if (user?.id) del.eq('user_id', user.id);
      const { error } = await del;
      if (error) throw error;
      return true;
    },
    onSuccess: () => {
      if (isOnline()) queryClient.invalidateQueries({ queryKey: key });
    },
  });
}



// Financial Summary
export function useFinancialSummary(year?: number, month?: number) {
  const now = new Date();
  const targetYear = year ?? now.getFullYear();
  const targetMonth = month ?? now.getMonth() + 1;

  // Construct date range for the month
  const startDate = new Date(targetYear, targetMonth - 1, 1).toISOString().split('T')[0];
  const endDate = new Date(targetYear, targetMonth, 0).toISOString().split('T')[0];

  const { user } = useAuth();
  const key = transactionsKey(user?.id);
  const userId = user?.id;

  return useQuery({
    queryKey: [...key, 'summary', targetYear, targetMonth],
    queryFn: async () => {
      const q = supabase
        .from('transactions')
        .select('*')
        .gte('date', startDate)
        .lte('date', endDate);
      if (userId) q.eq('user_id', userId);
      const { data: raw, error } = await q;

      if (error) throw error;
      const transactions = userId
        ? filterToCurrentUser(
            (raw ?? []) as (Transaction & { user_id?: string | null })[],
            userId,
            'transactions (summary)'
          )
        : (raw ?? []);

      let totalIncome = 0;
      let totalExpenses = 0;

      transactions.forEach((t) => {
        const amt = Number(t.amount) || 0;
        if (isCashIn(t)) totalIncome += amt;
        if (isCashOut(t)) totalExpenses += amt;
      });

      return {
        income: round1(totalIncome),
        expenses: round1(totalExpenses),
        savings: round1(totalIncome - totalExpenses),
        savingsRate: totalIncome > 0 ? round1(((totalIncome - totalExpenses) / totalIncome) * 100) : 0
      };
    },
    enabled: !!user?.id,
  });
}

// Category breakdown for current month (optionally from a pre-filtered list)
function computeBreakdownFromTransactions(transactions: Transaction[]) {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const round2 = (n: number) => Math.round(n * 100) / 100;

  const monthlyTransactions = transactions.filter((t) => {
    const date = new Date(t.date);
    return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
  });

  const expensesByCategory: Record<string, number> = {};
  const incomeByCategory: Record<string, number> = {};

  monthlyTransactions.forEach((t) => {
    const amt = Number(t.amount) || 0;
    if (isCashOut(t)) {
      expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + amt;
      return;
    }
    if (isCashIn(t)) {
      incomeByCategory[t.category] = (incomeByCategory[t.category] || 0) + amt;
    }
  });

  // Avoid rounding on every increment (can drift significantly over many transactions).
  // Only round at the end for display / derived stats.
  for (const k of Object.keys(expensesByCategory)) expensesByCategory[k] = round2(expensesByCategory[k]);
  for (const k of Object.keys(incomeByCategory)) incomeByCategory[k] = round2(incomeByCategory[k]);

  const totalExpenses = round2(Object.values(expensesByCategory).reduce((a, b) => a + b, 0));
  const totalIncome = round2(Object.values(incomeByCategory).reduce((a, b) => a + b, 0));

  return {
    expensesByCategory,
    incomeByCategory,
    totalExpenses,
    totalIncome,
    balance: round2(totalIncome - totalExpenses),
    transactions: monthlyTransactions,
  };
}

/** Breakdown from a given list (e.g. filtered by bank). Use for bank-scoped stats. */
export function getBreakdownFromTransactions(transactions: Transaction[]) {
  return computeBreakdownFromTransactions(transactions);
}

// Category breakdown for current month (all transactions)
export function useCategoryBreakdown() {
  const { data: transactions = [] } = useTransactions();
  return computeBreakdownFromTransactions(transactions);
}


