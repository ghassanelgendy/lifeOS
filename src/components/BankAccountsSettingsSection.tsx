import { useState } from 'react';
import { Landmark, Pencil, Trash2, Check, X } from 'lucide-react';
import { AddButton, Button, Input, ConfirmSheet, Spinner } from './ui';
import {
  useUserBanks,
  useSyncDetectedBanks,
  useAddBank,
  useRenameBank,
  useRemoveBank,
  useSetBankAccounts,
} from '../hooks/useUserBanks';
import { useTransactions } from '../hooks/useFinance';
import { normalizeBankName } from '../lib/bankDetection';
import { BankAccountList } from './finance/BankAccountList';
import { normalizeAccountLabel } from '../lib/finance/accountFormat';
import type { UserBank } from '../types/schema';

/** The card / account numbers a bank carries; the transaction form picks from these. */
function RegisteredAccounts({ bank }: { bank: UserBank }) {
  const setAccounts = useSetBankAccounts();
  const [draft, setDraft] = useState('');
  const accounts = bank.accounts ?? [];
  const label = normalizeAccountLabel(draft);
  const valid = !!label && /^\*{4}\d{4}$/.test(label) && draft.replace(/\D/g, '').length >= 2;

  const add = () => {
    if (!valid || !label) return;
    setAccounts.mutate({ id: bank.id, accounts: [...accounts, label] }, { onSuccess: () => setDraft('') });
  };

  return (
    <div className="space-y-2 border-t border-border pt-2">
      <p className="text-xs text-muted-foreground">Cards and accounts (last 4 digits)</p>
      {accounts.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {accounts.map((a) => (
            <span key={a} className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs tabular-nums">
              {a}
              <button
                type="button"
                aria-label={`Remove ${a}`}
                onClick={() => setAccounts.mutate({ id: bank.id, accounts: accounts.filter((x) => x !== a) })}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <Input
          value={draft}
          inputMode="numeric"
          maxLength={8}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add();
          }}
          placeholder="e.g. 0050"
          className="flex-1 h-8"
        />
        <Button size="sm" variant="ghost" onClick={add} disabled={!valid || setAccounts.isPending}>
          Add
        </Button>
      </div>
    </div>
  );
}

export function BankAccountsSettingsSection() {
  const { data: savedBanks = [], isLoading } = useUserBanks();
  // Older versions saved InstaPay as a bank; it is not one.
  const banks = savedBanks.filter((b) => normalizeBankName(b.name));
  const { data: transactions = [] } = useTransactions();
  useSyncDetectedBanks(transactions);
  const addBank = useAddBank();
  const renameBank = useRenameBank();
  const removeBank = useRemoveBank();

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const handleAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    addBank.mutate(trimmed, { onSuccess: () => setNewName('') });
  };

  const startEditing = (id: string, currentName: string) => {
    setEditingId(id);
    setEditingName(currentName);
  };

  const commitEditing = (oldName: string) => {
    if (!editingId) return;
    const trimmed = editingName.trim();
    if (!trimmed || trimmed === oldName) {
      setEditingId(null);
      return;
    }
    renameBank.mutate(
      { id: editingId, oldName, newName: trimmed },
      { onSuccess: () => setEditingId(null) }
    );
  };

  const pendingDeleteBank = banks.find((b) => b.id === pendingDeleteId);

  return (
    <section id="settings-accounts" className="rounded-xl border border-border bg-card overflow-hidden scroll-mt-20">
      <div className="p-4 border-b border-border">
        <h2 className="font-semibold">Bank accounts</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Create your banks here and register each card or account by its last digits. New transactions pick the bank and card from this list instead of typing it. Banks are also detected from bank SMS; renaming keeps all past transactions linked.
        </p>
      </div>
      <div className="p-4 space-y-3">
        <div className="flex gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd();
            }}
            placeholder="Add a bank (e.g. QNB, CIB, Cash)…"
            className="flex-1"
          />
          <AddButton
            onClick={handleAdd}
            disabled={addBank.isPending || !newName.trim()}
            label="Add bank account"
          />
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <Spinner size="xs" decorative />
            <span>Loading accounts…</span>
          </div>
        ) : banks.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No bank accounts detected yet. Banks are added automatically when bank SMS alerts arrive or when you log a transaction.
          </p>
        ) : (
          <div className="space-y-2">
            {banks.map((bank) => (
              <div key={bank.id} className="flex items-center justify-between rounded-lg border border-border p-3 gap-2">
                {editingId === bank.id ? (
                  <>
                    <Input
                      autoFocus
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEditing(bank.name);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1"
                    />
                    <Button size="sm" variant="ghost" onClick={() => commitEditing(bank.name)} disabled={renameBank.isPending}>
                      <Check size={16} />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                      <X size={16} />
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Landmark size={16} className="text-muted-foreground shrink-0" />
                        <p className="font-medium truncate">{bank.name}</p>
                      </div>
                      <BankAccountList bank={bank.name} />
                      <RegisteredAccounts bank={bank} />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button size="sm" variant="ghost" onClick={() => startEditing(bank.id, bank.name)}>
                        <Pencil size={16} />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setPendingDeleteId(bank.id)}>
                        <Trash2 size={16} className="text-destructive" />
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {pendingDeleteBank && (
        <ConfirmSheet
          isOpen
          title={`Remove ${pendingDeleteBank.name}?`}
          message="It will no longer be selectable for new transactions. Existing transactions keep their history and are not deleted."
          confirmLabel="Remove"
          confirmVariant="destructive"
          onConfirm={() => {
            removeBank.mutate(pendingDeleteBank.id);
            setPendingDeleteId(null);
          }}
          onCancel={() => setPendingDeleteId(null)}
        />
      )}
    </section>
  );
}
