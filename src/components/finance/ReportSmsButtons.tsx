import { useAuth } from '../../hooks/useAuth';
import { useDeleteTransaction } from '../../hooks/useFinance';
import { translateUiPhrase } from '../../lib/i18n';
import { useUIStore } from '../../stores/useUIStore';
import { flushSamples, previewSample, queueSample } from '../../lib/smsModel/sharing';
import { updateCorpusFromTransaction } from '../../lib/smsModel/corpus';
import type { Transaction } from '../../types/schema';

/** For users who share corrections: report a wrongly imported SMS, seeing exactly what is sent. */
export function ReportSmsButtons({ transaction, onDeleted }: { transaction: Transaction | undefined; onDeleted: () => void }) {
  const { user } = useAuth();
  const remove = useDeleteTransaction();
  const lang = useUIStore((state) => state.language);
  if (!user || !transaction || transaction.source !== 'sms') return null;
  const preview = previewSample(user.id, transaction);
  if (!preview) return null;

  const report = (kind: 'other' | 'declined') => {
    const question = 'Delete this transaction and share the redacted text?';
    if (!window.confirm(translateUiPhrase(question, lang) ?? question)) return;
    if (queueSample(user.id, transaction, { kind, direction: null })) void flushSamples(user.id);
    void updateCorpusFromTransaction(user.id, transaction, { kind, direction: null });
    remove.mutate(transaction.id, { onSuccess: onDeleted });
  };

  return (
    <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs">
      <p className="text-muted-foreground">This is what will be shared:</p>
      <p data-no-translate dir="auto" className="break-words font-mono">
        {preview}
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => report('other')} className="min-h-10 font-medium text-primary hover:underline">
          Not a transaction
        </button>
        <button type="button" onClick={() => report('declined')} className="min-h-10 font-medium text-primary hover:underline">
          Declined
        </button>
      </div>
    </div>
  );
}
