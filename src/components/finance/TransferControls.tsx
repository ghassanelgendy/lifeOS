import { ArrowLeftRight } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import type { Transaction } from '../../types/schema';

function noticeText(transaction: Transaction): string {
  if (transaction.void_reason === 'declined') return 'Declined: not counted';
  if (transaction.void_reason === 'reversed') return 'Reversed: not counted';
  return 'Bill reminder';
}

/** Marks a row that is not counted as income or spending. */
export function LedgerBadge({ transaction }: { transaction: Transaction }) {
  if (!transaction.is_self_transfer && !transaction.is_notice) return null;
  return (
    <span
      data-ledger-badge
      className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground"
      title="Not counted as income or spending"
    >
      {transaction.is_self_transfer && <ArrowLeftRight size={10} aria-hidden />}
      {transaction.is_self_transfer ? 'Own transfer' : noticeText(transaction)}
    </span>
  );
}

/** In the edit sheet: the user's say on whether this moved money between their own accounts. */
export function TransferToggle({ transaction }: { transaction: Transaction | undefined }) {
  const setOverride = useUIStore((s) => s.setFinanceTransferOverride);
  if (!transaction) return null;
  if (transaction.void_reason) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs">
        <span className="text-muted-foreground">{noticeText(transaction)}</span>
        <button
          type="button"
          onClick={() => setOverride(transaction.id, 'normal')}
          className="font-medium text-primary hover:underline"
        >
          Count it anyway
        </button>
      </div>
    );
  }
  return (
    <label className="flex items-start gap-2 text-sm">
      <input
        type="checkbox"
        checked={!!transaction.is_self_transfer}
        onChange={(e) => setOverride(transaction.id, e.target.checked ? 'transfer' : 'normal')}
        className="mt-0.5 rounded border-border"
      />
      <span>
        Transfer between my accounts
        <span className="block text-xs text-muted-foreground">Not counted as income or spending.</span>
      </span>
    </label>
  );
}
