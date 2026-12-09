import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { format } from 'date-fns';
import { useRecategorize } from '../../hooks/useFinance';
import {
  correctionMatch,
  isDefaultCategory,
  matchingPast,
  reverseChanges,
  suggestRecategorizations,
  type CategoryChange,
  type RecatRow,
} from '../../lib/finance/recategorize';
import { ruleKeyFor } from '../../lib/finance/learnRule';
import { isOnline } from '../../lib/offlineSync';
import { formatCurrency, cn } from '../../lib/utils';
import { useUIStore } from '../../stores/useUIStore';
import type { Transaction } from '../../types/schema';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { toast, useToastStore } from '../ui/Toast';

/** A saved manual edit: the row as it was and what was written. */
export interface CategoryCorrection {
  prev: Transaction;
  data: Partial<Transaction>;
}

interface Item {
  row: RecatRow;
  change: CategoryChange;
  guess: boolean;
  preselected: boolean;
}

const LABELS: Record<string, string> = {
  salary: 'Salary',
  freelance: 'Freelance',
  investment: 'Investment',
  other_income: 'Other income',
  food: 'Food & Dining',
  transport: 'Transportation',
  utilities: 'Utilities',
  entertainment: 'Entertainment',
  health: 'Health',
  education: 'Education',
  shopping: 'Shopping',
  ipn: 'IPN',
  other_expense: 'Other',
};

/** Only what is on screen can be applied. */
const MAX_LISTED = 200;
/** The cached list can be cut off at the API's row limit. */
const CACHE_LIMIT = 1000;
const UNDO_MS = 20_000;
const EMPTY_TX: Transaction[] = [];

function subscribeOnline(notify: () => void) {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
}

function correctionItems(rows: RecatRow[], { prev, data }: CategoryCorrection): Item[] {
  const match = correctionMatch(prev, data);
  if (!match) return [];
  const ids = new Set(matchingPast(rows, match.pattern, match.type, match.category));
  ids.delete(prev.id);
  return rows
    .filter((row) => ids.has(row.id))
    .map((row) => ({
      row,
      change: { id: row.id, from: row.category, to: match.category },
      guess: false,
      // A category other than the default may have been chosen by hand.
      preselected: isDefaultCategory(row.category),
    }));
}

interface Props {
  transactions: Transaction[];
  correction: CategoryCorrection | null;
  onCorrectionDone: () => void;
  showButton: boolean;
}

export function CategorySuggestions({ transactions, correction, onCorrectionDone, showButton }: Props) {
  const { loadHistory, loadRules, apply } = useRecategorize();
  const privacyMode = useUIStore((s) => s.privacyMode);
  const online = useSyncExternalStore(subscribeOnline, isOnline, () => true);
  const [mode, setMode] = useState<'review' | 'correction' | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hasSuggestions, setHasSuggestions] = useState(false);
  const [checkVersion, setCheckVersion] = useState(0);
  const request = useRef(0);
  const stableTransactions = transactions.length === 0 ? EMPTY_TX : transactions;

  useEffect(() => {
    if (!showButton || !online) return;
    let cancelled = false;
    void (async () => {
      try {
        const [rows, rules] = await Promise.all([
          stableTransactions.length > 0 && stableTransactions.length < CACHE_LIMIT
            ? Promise.resolve(stableTransactions as RecatRow[])
            : loadHistory(),
          loadRules(),
        ]);
        if (cancelled) return;
        setHasSuggestions(suggestRecategorizations(rows, rules).length > 0);
      } catch {
        if (!cancelled) setHasSuggestions(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showButton, online, stableTransactions, loadHistory, loadRules, checkVersion]);

  const show = (next: Item[]) => {
    // Preselected rows first, so the cap never hides them behind unchecked ones.
    const listed = [...next].sort((a, b) => Number(b.preselected) - Number(a.preselected)).slice(0, MAX_LISTED);
    setItems(listed);
    setSelected(new Set(listed.filter((i) => i.preselected).map((i) => i.change.id)));
  };

  const close = () => {
    request.current += 1;
    if (mode === 'correction') onCorrectionDone();
    setMode(null);
    setItems(null);
    setError(false);
  };

  const openReview = async () => {
    const id = ++request.current;
    setMode('review');
    setItems(null);
    setError(false);
    try {
      const [rows, rules] = await Promise.all([loadHistory(), loadRules()]);
      if (request.current !== id) return;
      const byId = new Map(rows.map((r) => [r.id, r]));
      const suggestions = suggestRecategorizations(rows, rules);
      setHasSuggestions(suggestions.length > 0);
      show(
        suggestions.map((s) => ({
          row: byId.get(s.id)!,
          change: { id: s.id, from: s.from, to: s.to },
          guess: s.confidence < 0.7,
          // Guesses are listed but never ticked for the user.
          preselected: isDefaultCategory(s.from) && (s.source === 'repair' || s.confidence >= 0.7),
        })),
      );
    } catch {
      if (request.current === id) setError(true);
    }
  };

  // After a correction, ask only if other rows of the same merchant exist.
  useEffect(() => {
    if (!correction) return;
    if (!correctionMatch(correction.prev, correction.data) || !isOnline()) {
      onCorrectionDone();
      return;
    }
    const id = ++request.current;
    void (async () => {
      try {
        const rows = transactions.length < CACHE_LIMIT ? (transactions as RecatRow[]) : await loadHistory();
        if (request.current !== id) return;
        const found = correctionItems(rows, correction);
        if (found.length === 0) {
          onCorrectionDone();
          return;
        }
        setMode('correction');
        setError(false);
        show(found);
      } catch {
        if (request.current === id) onCorrectionDone();
      }
    })();
    // Runs once per correction; a refreshed transaction list must not reset the user's checkboxes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [correction]);

  const undo = async (done: CategoryChange[]) => {
    const result = await apply(reverseChanges(done));
    if (result.applied.length) {
      toast.show(`Restored ${result.applied.length} transactions`);
      setCheckVersion((v) => v + 1);
    }
    if (result.skipped.length) {
      toast.show(`${result.skipped.length} transactions changed elsewhere and were left as they are`);
    }
    if (result.failed.length) {
      const failed = reverseChanges(result.failed);
      useToastStore.getState().push({
        message: `Could not undo ${failed.length} transactions`,
        tone: 'error',
        actionLabel: 'Retry',
        onAction: () => void undo(failed),
        durationMs: UNDO_MS,
      });
    }
  };

  const applySelected = async () => {
    const changes = (items ?? []).filter((i) => selected.has(i.change.id)).map((i) => i.change);
    if (!changes.length || busy) return;
    setBusy(true);
    try {
      const result = await apply(changes);
      if (result.failed.length) toast.error(`Could not update ${result.failed.length} transactions`);
      if (result.skipped.length) {
        toast.show(`${result.skipped.length} transactions changed elsewhere and were left as they are`);
      }
      if (result.applied.length) {
        setCheckVersion((v) => v + 1);
        useToastStore.getState().push({
          message: `Updated ${result.applied.length} transactions`,
          actionLabel: 'Undo',
          onAction: () => void undo(result.applied),
          durationMs: UNDO_MS,
        });
      }
      close();
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const allSelected = !!items?.length && selected.size === items.length;
  const title =
    mode === 'correction' ? `Apply to ${items?.length ?? 0} past transactions from this merchant?` : 'Suggested categories';

  return (
    <>
      {showButton && hasSuggestions && (
        <div className="flex justify-end">
          <Button type="button" size="sm" variant="outline" onClick={() => void openReview()} disabled={!online}>
            Suggested categories
          </Button>
        </div>
      )}
      <Modal isOpen={mode !== null} onClose={() => !busy && close()} title="Suggested categories">
        <div className="space-y-3">
          {mode === 'correction' && <p className="text-sm font-medium text-foreground">{title}</p>}
          {error ? (
            <p className="text-sm text-destructive">Could not load past transactions</p>
          ) : !items ? (
            <p className="text-sm text-muted-foreground">Looking through past transactions</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing to suggest right now</p>
          ) : (
            <>
              <button
                type="button"
                className="text-sm font-medium text-primary"
                onClick={() => setSelected(allSelected ? new Set() : new Set(items.map((i) => i.change.id)))}
              >
                {allSelected ? 'Select none' : 'Select all'}
              </button>
              <ul className="divide-y divide-border">
                {items.map(({ row, change, guess }) => (
                  <li key={change.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0"
                        checked={selected.has(change.id)}
                        onChange={() => toggle(change.id)}
                      />
                      <span className="min-w-0 flex-1 text-start">
                        <span className="block truncate text-sm font-medium text-foreground" data-no-translate>
                          {ruleKeyFor(row) ?? row.description ?? '—'}
                        </span>
                        <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                          <span>{LABELS[change.from] ?? change.from}</span>
                          <span aria-hidden className="inline-block rtl:-scale-x-100">→</span>
                          <span className="font-semibold text-foreground">{LABELS[change.to] ?? change.to}</span>
                          {guess && (
                            <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold">Guess</span>
                          )}
                        </span>
                      </span>
                      <span className="shrink-0 text-end">
                        <span className={cn('block text-sm font-semibold tabular-nums', privacyMode && 'blur-sm')}>
                          {row.type === 'income' ? '+' : '−'}
                          {formatCurrency(row.amount)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {format(new Date(row.date), 'MMM d, yyyy')}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={close} disabled={busy}>
              {mode === 'correction' ? 'Only this one' : 'Cancel'}
            </Button>
            <Button type="button" onClick={() => void applySelected()} disabled={busy || !online || selected.size === 0}>
              Apply selected
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
