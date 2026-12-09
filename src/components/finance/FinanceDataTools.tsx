import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, ConfirmSheet } from '../ui';
import { toast } from '../ui/Toast';
import { useDeleteAllTransactions, useTransactions } from '../../hooks/useFinance';
import { useFeeRulesStore } from '../../stores/useFeeRulesStore';
import type { FeeRule } from '../../lib/finance/fees';

const field = 'w-full rounded-md border border-border bg-background px-2 py-1 text-sm tabular-nums';

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="text-xs text-muted-foreground">
      {label}
      <input
        type="number"
        min={0}
        step="any"
        className={field}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
      />
    </label>
  );
}

function RuleRow({ rule }: { rule: FeeRule }) {
  const { updateRule, removeRule } = useFeeRulesStore();
  return (
    <li className="space-y-2 rounded-lg border border-border/70 p-3">
      <div className="flex items-center gap-2">
        <input
          aria-label="Enabled"
          type="checkbox"
          checked={rule.enabled}
          onChange={(e) => updateRule(rule.id, { enabled: e.target.checked })}
        />
        <input
          aria-label="Rule name"
          className={field}
          value={rule.label}
          onChange={(e) => updateRule(rule.id, { label: e.target.value })}
        />
        <button type="button" aria-label="Remove rule" className="p-1 text-destructive" onClick={() => removeRule(rule.id)}>
          <Trash2 size={16} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground">
          Bank (blank = any)
          <input className={field} value={rule.bank} onChange={(e) => updateRule(rule.id, { bank: e.target.value })} />
        </label>
        <label className="text-xs text-muted-foreground">
          Type contains (a|b)
          <input className={field} value={rule.match} onChange={(e) => updateRule(rule.id, { match: e.target.value })} />
        </label>
        <NumberField label="Percent %" value={rule.percent} onChange={(percent) => updateRule(rule.id, { percent })} />
        <NumberField label="Fixed fee" value={rule.flat} onChange={(flat) => updateRule(rule.id, { flat })} />
        <NumberField label="Minimum" value={rule.min} onChange={(min) => updateRule(rule.id, { min })} />
        <NumberField label="Maximum (0 = none)" value={rule.max} onChange={(max) => updateRule(rule.id, { max })} />
      </div>
    </li>
  );
}

/** Finance › transaction fee rules, and clearing the transactions the user sees. */
export function FinanceDataTools() {
  const { rules, addRule, reset } = useFeeRulesStore();
  const { data: transactions = [] } = useTransactions();
  const deleteAll = useDeleteAllTransactions();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');

  const close = () => {
    setConfirming(false);
    setTyped('');
  };

  return (
    <details className="mt-6 rounded-xl border border-border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">Fees &amp; data</summary>
      <div className="mt-4 space-y-4">
        <section className="space-y-2">
          <h3 className="text-sm font-medium">Transaction fees</h3>
          <p className="text-xs text-muted-foreground">
            The first matching rule decides the fee on every outgoing transaction, and the fee is counted in your spending.
            A rule naming a bank and a type wins over a broader one. Changing a rule re-prices all transactions.
          </p>
          <ul className="space-y-2">
            {rules.map((rule) => (
              <RuleRow key={rule.id} rule={rule} />
            ))}
          </ul>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => addRule({ label: 'New rule', bank: '', match: '', percent: 0, flat: 0, min: 0, max: 0, enabled: true })}
            >
              <Plus size={14} /> Add rule
            </Button>
            <Button variant="ghost" size="sm" onClick={reset}>
              Restore defaults
            </Button>
          </div>
        </section>

        <section className="space-y-2 border-t border-border pt-4">
          <h3 className="text-sm font-medium text-destructive">Delete all transactions</h3>
          <p className="text-xs text-muted-foreground">
            Removes every transaction from your account and from this app. The bank messages already shared for AI
            training are not touched.
          </p>
          <Button variant="destructive" size="sm" disabled={transactions.length === 0} onClick={() => setConfirming(true)}>
            Delete all {transactions.length} transactions
          </Button>
        </section>
      </div>
      <ConfirmSheet
        isOpen={confirming}
        title="Delete all transactions"
        message={`This permanently deletes ${transactions.length} transactions. Type DELETE to confirm.`}
        confirmLabel="Delete all"
        isLoading={deleteAll.isPending}
        onCancel={close}
        onConfirm={() => {
          if (typed.trim() !== 'DELETE') return;
          deleteAll.mutate(undefined, {
            onSuccess: () => {
              toast.show('All transactions deleted');
              close();
            },
            onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not delete transactions'),
          });
        }}
      >
        <input
          aria-label="Type DELETE to confirm"
          className={`${field} mt-3`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="DELETE"
        />
      </ConfirmSheet>
    </details>
  );
}
