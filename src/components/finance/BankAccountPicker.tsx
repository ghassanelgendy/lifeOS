import { useMemo } from 'react';
import { useUserBanks } from '../../hooks/useUserBanks';
import { useBankAccounts } from '../../hooks/useFinance';
import { normalizeAccountLabel } from '../../lib/finance/accountFormat';
import { detectActiveBanks, normalizeBankName } from '../../lib/bankDetection';
import { Select } from '../ui';

/** Cash has no card or account number to choose. */
const CASH = 'cash';

/** The bank's registered card / account numbers, plus any the ledger already found for it. */
export function useBankAccountOptions(bank: string | undefined, current?: string): string[] {
  const { data: savedBanks = [] } = useUserBanks();
  const ledgerAccounts = useBankAccounts();
  return useMemo(() => {
    const name = normalizeBankName(bank)?.toLowerCase();
    if (!name || name === CASH) return [];
    const found = new Set<string>();
    for (const b of savedBanks) {
      if (normalizeBankName(b.name)?.toLowerCase() !== name) continue;
      for (const a of b.accounts ?? []) found.add(a);
    }
    for (const a of ledgerAccounts) {
      if (a.bank.toLowerCase() !== name) continue;
      for (const id of [a.id, ...a.linked]) {
        const label = normalizeAccountLabel(id);
        if (label) found.add(label);
      }
    }
    const kept = normalizeAccountLabel(current);
    if (kept) found.add(kept);
    return [...found].sort();
  }, [bank, current, savedBanks, ledgerAccounts]);
}

interface PickerProps {
  banks: string[];
  bank: string | undefined;
  account: string | undefined;
  onChange: (next: { bank: string | undefined; account: string | undefined }) => void;
}

/**
 * Bank and card / account number for a transaction: both are picked from what is registered in
 * Settings, never typed, so the same account can't end up spelled three ways.
 */
export function BankAccountPicker({ banks, bank, account, onChange }: PickerProps) {
  const options = useBankAccountOptions(bank, account);
  const bankList = useMemo(() => {
    const names = detectActiveBanks(banks.map((name) => ({ name })), []);
    if (!names.some((n) => n.toLowerCase() === CASH)) names.push('Cash');
    if (bank && !names.some((n) => n.toLowerCase() === bank.toLowerCase())) names.push(bank);
    return names;
  }, [banks, bank]);

  return (
    <div className="grid grid-cols-2 gap-3">
      <Select
        label="Bank"
        value={bank ?? ''}
        onChange={(e) => onChange({ bank: e.target.value || undefined, account: undefined })}
        options={[{ value: '', label: 'Choose a bank…' }, ...bankList.map((n) => ({ value: n, label: n }))]}
      />
      {options.length > 0 && (
        <Select
          label="Card / account"
          value={normalizeAccountLabel(account) ?? ''}
          onChange={(e) => onChange({ bank, account: e.target.value || undefined })}
          options={[{ value: '', label: 'Not specified' }, ...options.map((o) => ({ value: o, label: o }))]}
        />
      )}
    </div>
  );
}
