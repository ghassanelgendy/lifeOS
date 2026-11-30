import { CreditCard, Landmark } from 'lucide-react';
import { useBankAccounts } from '../../hooks/useFinance';
import { useUIStore } from '../../stores/useUIStore';
import type { BankAccount } from '../../lib/finance/ledger';
import { Select } from '../ui';

export const accountLabel = (account: BankAccount) =>
  [
    `${account.isCard ? 'Card' : 'Account'} ••${account.id}`,
    account.linked.length > 0 ? `also ${account.linked.map((id) => `••${id}`).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * The accounts found at one bank. Banks write the account number on InstaPay alerts and the card
 * number on purchases, so any number can be folded into another that is the same money.
 */
export function BankAccountList({ bank }: { bank: string }) {
  const accounts = useBankAccounts().filter((a) => a.bank === bank);
  const setLink = useUIStore((s) => s.setFinanceAccountLink);
  if (accounts.length === 0) return null;

  return (
    <ul className="space-y-2 border-t border-border pt-2" data-bank-accounts={bank}>
      {accounts.map((account) => {
        const Icon = account.isCard ? CreditCard : Landmark;
        const others = accounts.filter((a) => a.key !== account.key);
        return (
          <li key={account.key} className="space-y-1">
            <div className="flex items-center gap-1.5 text-sm">
              <Icon size={14} className="shrink-0 text-muted-foreground" aria-hidden />
              <span className="font-medium tabular-nums">{accountLabel(account)}</span>
            </div>
            {account.linked.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setLink(`${bank}|${id}`, id)}
                className="text-xs text-primary hover:underline me-3"
              >
                ••{id} is a different account
              </button>
            ))}
            {others.length > 0 && (
              <Select
                aria-label={`Is ••${account.id} the same money as another ${bank} number?`}
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  setLink(`${bank}|${account.id}`, e.target.value);
                  // The chosen account must stand on its own, or the two would point at each other.
                  setLink(`${bank}|${e.target.value}`, e.target.value);
                }}
                options={[
                  { value: '', label: 'Same account as…' },
                  ...others.map((o) => ({ value: o.id, label: `••${o.id}` })),
                ]}
                className="h-8 min-h-8 py-0 text-xs px-2 w-auto"
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
