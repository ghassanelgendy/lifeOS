import { useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { findMissingUserBanks, normalizeBankName } from '../lib/bankDetection';
import { normalizeAccountLabel } from '../lib/finance/accountFormat';
import type { Transaction, UserBank } from '../types/schema';

const USER_BANKS_KEY = ['user_banks'];
const TRANSACTIONS_KEY = ['transactions'];

/**
 * Banks are detected automatically from incoming bank SMS alerts and user transactions
 * rather than seeding hardcoded personal Egyptian bank names on every new account.
 */
export const DEFAULT_BANK_NAMES = [] as const;

function userBanksKey(userId: string | undefined) {
  return [...USER_BANKS_KEY, userId] as const;
}

export function useUserBanks() {
  const { user } = useAuth();
  const key = userBanksKey(user?.id);
  return useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_banks')
        .select('*')
        .order('name');
      if (error) throw error;
      return (data ?? []) as UserBank[];
    },
    enabled: !!user?.id,
  });
}

/**
 * Fire-and-forget helper that ensures a bank name from a newly created/updated transaction
 * is persisted in `user_banks` (ignoring unique constraint conflicts).
 */
export async function ensureUserBankRegistered(bankName: string | null | undefined): Promise<boolean> {
  const normalized = normalizeBankName(bankName);
  if (!normalized) return false;
  try {
    const { error } = await supabase.from('user_banks').insert({ name: normalized });
    if (error && error.code !== '23505') {
      console.warn('[useUserBanks] Failed to auto-register bank:', normalized, error.message);
      return false;
    }
    return !error;
  } catch {
    return false;
  }
}

/**
 * Automatically discovers banks present in the user's transactions (e.g. from native bank SMS
 * or manual entry) that aren't yet in `user_banks` and registers them silently in the background.
 */
export function useSyncDetectedBanks(
  transactions: ReadonlyArray<Pick<Transaction, 'bank'>> | undefined
) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: banks, isSuccess: banksLoaded } = useUserBanks();
  const attemptedRef = useRef<Set<string>>(new Set());
  const lastUserIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (lastUserIdRef.current !== user?.id) {
      lastUserIdRef.current = user?.id;
      attemptedRef.current.clear();
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id || !banksLoaded || !transactions?.length) return;
    const missing = findMissingUserBanks(banks, transactions).filter(
      (name) => !attemptedRef.current.has(name.toLowerCase())
    );
    if (missing.length === 0) return;

    for (const name of missing) {
      attemptedRef.current.add(name.toLowerCase());
    }

    let cancelled = false;
    void (async () => {
      let insertedAny = false;
      for (const name of missing) {
        const inserted = await ensureUserBankRegistered(name);
        if (inserted) insertedAny = true;
      }
      if (!cancelled && insertedAny) {
        queryClient.invalidateQueries({ queryKey: userBanksKey(user.id) });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.id, banksLoaded, banks, transactions, queryClient]);
}

/** Add a new bank name for the current user. */
export function useAddBank() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = userBanksKey(user?.id);

  return useMutation({
    mutationFn: async (name: string) => {
      const trimmed = normalizeBankName(name);
      if (!trimmed) throw new Error('Bank name is required');
      const { data, error } = await supabase
        .from('user_banks')
        .insert({ name: trimmed })
        .select()
        .single();
      if (error) throw error;
      return data as UserBank;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

/**
 * Rename a bank. The `bank` column on transactions is a plain text field (not a foreign
 * key), so renaming only the `user_banks` row would silently detach every existing
 * transaction from its account. To keep them linked to the same entity under its new
 * name, every transaction whose `bank` matches the old name is updated to the new one.
 */
export function useRenameBank() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = userBanksKey(user?.id);

  return useMutation({
    mutationFn: async ({ id, oldName, newName }: { id: string; oldName: string; newName: string }) => {
      const trimmed = normalizeBankName(newName);
      if (!trimmed) throw new Error('Bank name is required');
      if (trimmed === oldName) return;

      const { error: renameError } = await supabase
        .from('user_banks')
        .update({ name: trimmed })
        .eq('id', id);
      if (renameError) throw renameError;

      if (user?.id) {
        const { error: relinkError } = await supabase
          .from('transactions')
          .update({ bank: trimmed })
          .eq('user_id', user.id)
          .eq('bank', oldName);
        if (relinkError) throw relinkError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: [...TRANSACTIONS_KEY, user?.id] });
    },
  });
}

/** Remove a bank from the user's list. Existing transactions keep their `bank` text as-is (history is preserved); it just stops appearing as a selectable option for new transactions. */
export function useRemoveBank() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = userBanksKey(user?.id);

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('user_banks').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

/** Replace the card / account numbers registered under a bank (kept as "****dddd", deduplicated). */
export function useSetBankAccounts() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const key = userBanksKey(user?.id);

  return useMutation({
    mutationFn: async ({ id, accounts }: { id: string; accounts: string[] }) => {
      const clean = [
        ...new Set(accounts.map((a) => normalizeAccountLabel(a)).filter((a): a is string => !!a)),
      ].sort();
      const { error } = await supabase.from('user_banks').update({ accounts: clean }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
