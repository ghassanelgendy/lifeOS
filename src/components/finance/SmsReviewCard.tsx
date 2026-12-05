import { useState } from 'react';
import { normalizeDigits } from '../../../supabase/functions/_shared/smsGuard.ts';
import type { ReviewDecision } from '../../lib/androidSms/reviewActions';
import type { ReviewItem } from '../../lib/androidSms/reviewStore';
import type { ReviewReason } from '../../lib/androidSms/triage';
import { useI18n } from '../../lib/i18n';
import { previewMessage } from '../../lib/smsModel/sharing';
import { cn } from '../../lib/utils';
import { Button, Input, Select } from '../ui';

const REASONS: Record<ReviewReason, string> = {
  new_sender: 'New sender or wording',
  disagreement: 'The two readers disagree',
  foreign_currency: 'Not clearly in Egyptian pounds',
  unsure: 'Not sure this is a transaction',
  unreadable: 'The text could not be read',
};

const CATEGORIES = {
  Out: [
    { value: 'food', label: 'Food & Dining' },
    { value: 'transport', label: 'Transportation' },
    { value: 'utilities', label: 'Utilities' },
    { value: 'entertainment', label: 'Entertainment' },
    { value: 'health', label: 'Health' },
    { value: 'education', label: 'Education' },
    { value: 'shopping', label: 'Shopping' },
    { value: 'ipn', label: 'IPN' },
    { value: 'other_expense', label: 'Other' },
  ],
  In: [
    { value: 'salary', label: 'Salary' },
    { value: 'freelance', label: 'Freelance' },
    { value: 'investment', label: 'Investment' },
    { value: 'other_income', label: 'Other' },
  ],
};

const parseAmount = (text: string) => {
  const clean = normalizeDigits(text).replace(/[,\s]/g, '');
  return /^\d+(?:\.\d+)?$/.test(clean) ? Number(clean) : NaN;
};

interface Props {
  item: ReviewItem;
  onConfirm(item: ReviewItem, decision: ReviewDecision): Promise<void>;
  onDismiss(item: ReviewItem, kind: 'other' | 'declined'): Promise<void>;
}

export function SmsReviewCard({ item, onConfirm, onDismiss }: Props) {
  const { formatDate } = useI18n();
  const [amount, setAmount] = useState(item.amount == null ? '' : String(item.amount));
  const [direction, setDirection] = useState(item.direction);
  const [entity, setEntity] = useState(item.entity ?? '');
  const [category, setCategory] = useState(item.category ?? '');
  const [busy, setBusy] = useState(false);

  const options = CATEGORIES[direction ?? 'Out'];
  const chosen = options.some((o) => o.value === category) ? category : options[options.length - 1].value;
  const value = parseAmount(amount);
  const ready = value > 0 && direction !== null;
  const preview = previewMessage(item.userId, item.sender, item.body);
  const id = `review-${item.id}`;

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };

  return (
    <article aria-labelledby={`${id}-sender`} className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id={`${id}-sender`} data-no-translate dir="auto" className="min-w-0 break-words text-base font-semibold">
          {item.sender}
        </h2>
        <time data-no-translate className="text-xs text-muted-foreground">
          {formatDate(new Date(item.timestamp), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
        </time>
        <p className="basis-full text-xs font-medium text-primary">{REASONS[item.reason]}</p>
      </header>

      <p data-no-translate dir="auto" className="whitespace-pre-wrap break-words rounded-lg bg-secondary/50 p-3 text-start text-sm">
        {item.body}
      </p>

      {item.originalAmount != null && (
        <div className="space-y-1 text-sm">
          <p>
            <span>Amount in the message:</span>{' '}
            <bdi data-no-translate dir="ltr" className="font-semibold">
              {item.originalAmount} {item.currency ?? '?'}
            </bdi>
          </p>
          <p className="text-xs text-muted-foreground">lifeOS keeps money in Egyptian pounds. Enter what this came to in pounds.</p>
        </div>
      )}

      <div role="group" aria-label="Direction" className="grid grid-cols-2 gap-2">
        {(['Out', 'In'] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={direction === d}
            data-haptic="selection"
            onClick={() => setDirection(d)}
            className={cn(
              'min-h-12 rounded-lg border px-2 text-sm font-medium',
              direction === d ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground',
            )}
          >
            {d === 'Out' ? 'Money out' : 'Money in'}
          </button>
        ))}
      </div>

      <Input id={`${id}-amount`} label="Amount (EGP)" inputMode="decimal" dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <Input id={`${id}-entity`} label="Merchant or person" dir="auto" value={entity} onChange={(e) => setEntity(e.target.value)} />
      <Select id={`${id}-category`} label="Category" className="h-12 py-0" options={options} value={chosen} onChange={(e) => setCategory(e.target.value)} />

      <Button
        className="min-h-12 w-full"
        disabled={busy || !ready}
        onClick={() => void run(() => onConfirm(item, { amount: value, direction: direction!, entity, category: chosen }))}
      >
        Add to Finance
      </Button>
      {!ready && <p className="text-xs text-muted-foreground">Choose money in or out and enter the amount to add it.</p>}

      {preview && (
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>If you dismiss it, this is what will be shared:</p>
          <p data-no-translate dir="auto" className="break-words font-mono">
            {preview}
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-full min-h-12 whitespace-normal" disabled={busy} onClick={() => void run(() => onDismiss(item, 'other'))}>
          Not a transaction
        </Button>
        <Button variant="outline" className="h-full min-h-12 whitespace-normal" disabled={busy} onClick={() => void run(() => onDismiss(item, 'declined'))}>
          Declined
        </Button>
      </div>
    </article>
  );
}
