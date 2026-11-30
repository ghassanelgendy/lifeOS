import { isPaymentNetwork } from '../../supabase/functions/_shared/banks.ts';

const PLACEHOLDER_BANKS = new Set([
  '-',
  '—',
  '–',
  'n/a',
  'na',
  'none',
  'null',
  'unknown',
  'unspecified',
]);

/**
 * Normalizes a raw bank name from a transaction, SMS parser, or user input.
 * Returns `null` for empty strings or placeholder values like `"—"` or `"Unknown"`.
 */
export function normalizeBankName(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  if (PLACEHOLDER_BANKS.has(cleaned.toLowerCase())) return null;
  if (isPaymentNetwork(cleaned)) return null;
  return cleaned;
}

/**
 * Automatically builds the deduplicated, sorted list of banks for an account from its
 * saved `user_banks` rows and every distinct `transaction.bank` (SMS or manual).
 * Deduplicates case-insensitively while preferring the saved `user_banks` casing.
 */
export function detectActiveBanks(
  savedBanks: ReadonlyArray<{ name?: string | null }> | null | undefined,
  transactions: ReadonlyArray<{ bank?: string | null }> | null | undefined
): string[] {
  const byLower = new Map<string, string>();

  if (savedBanks) {
    for (const row of savedBanks) {
      const name = normalizeBankName(row?.name);
      if (!name) continue;
      const key = name.toLowerCase();
      if (!byLower.has(key)) byLower.set(key, name);
    }
  }

  if (transactions) {
    for (const tx of transactions) {
      const name = normalizeBankName(tx?.bank);
      if (!name) continue;
      const key = name.toLowerCase();
      if (!byLower.has(key)) byLower.set(key, name);
    }
  }

  return Array.from(byLower.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Returns bank names present in `transactions` that are not yet persisted in `user_banks`
 * (case-insensitive comparison) so the app can silently register them automatically.
 */
export function findMissingUserBanks(
  savedBanks: ReadonlyArray<{ name?: string | null }> | null | undefined,
  transactions: ReadonlyArray<{ bank?: string | null }> | null | undefined
): string[] {
  const existing = new Set<string>();
  if (savedBanks) {
    for (const row of savedBanks) {
      const name = normalizeBankName(row?.name);
      if (name) existing.add(name.toLowerCase());
    }
  }

  const missing = new Map<string, string>();
  if (transactions) {
    for (const tx of transactions) {
      const name = normalizeBankName(tx?.bank);
      if (!name) continue;
      const key = name.toLowerCase();
      if (!existing.has(key) && !missing.has(key)) {
        missing.set(key, name);
      }
    }
  }

  return Array.from(missing.values()).sort((a, b) => a.localeCompare(b));
}
