import { useRef, useState } from 'react';
import { History, Square } from 'lucide-react';
import { useRunSmsImport } from '../../hooks/useAndroidSmsImport';
import { useAuth } from '../../hooks/useAuth';
import { LifeOSAndroidBridge } from '../../lib/androidNativeSession';
import { ensureConsent } from '../../lib/consent';
import { describeSmsImport } from '../../lib/androidSms/importStatus';
import type { SmsIngestResult } from '../../lib/androidSms/ingest';
import { Button } from '../ui';
import { SmsReviewLink } from '../finance/SmsReviewLink';

export type SmsBackfillRangeId = '60d' | '180d' | '365d' | 'all';

const BACKFILL_RANGES: ReadonlyArray<{ id: SmsBackfillRangeId; label: string; buttonLabel: string; days: number }> = [
  { id: '60d', label: '60 days', buttonLabel: 'Import last 60 days', days: 60 },
  { id: '180d', label: '6 months', buttonLabel: 'Import last 6 months', days: 180 },
  { id: '365d', label: '1 year', buttonLabel: 'Import last 1 year', days: 365 },
  { id: 'all', label: 'All time', buttonLabel: 'Import all bank SMS', days: 0 },
];

interface SyncProgress {
  scanned: number;
  total: number;
  imported: number;
  duplicates: number;
  ignored: number;
  review: number;
}

const isUnimplementedError = (err: unknown) =>
  err instanceof Error && /not implemented|unimplemented/i.test(err.message);

const addTotals = (acc: SmsIngestResult, next: SmsIngestResult): SmsIngestResult => ({
  imported: acc.imported + next.imported,
  duplicates: acc.duplicates + next.duplicates,
  ignored: acc.ignored + next.ignored,
  review: acc.review + next.review,
});

/** Android only: historical inbox import with selectable range up to All time and chunked progress. */
export function AndroidSmsBackfill({ hasSmsPermission }: { hasSmsPermission: boolean }) {
  const { user } = useAuth();
  const runImport = useRunSmsImport();
  const [rangeId, setRangeId] = useState<SmsBackfillRangeId>('all');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const cancelledRef = useRef(false);

  const selectedRange = BACKFILL_RANGES.find((r) => r.id === rangeId) ?? BACKFILL_RANGES[3];

  const runLegacyBackfill = async (days: number) => {
    setMessage('Reading your inbox…');
    try {
      const { scanned } = await LifeOSAndroidBridge.backfillSms({ days });
      setProgress({ scanned, total: scanned, imported: 0, duplicates: 0, ignored: 0, review: 0 });
    } catch (error) {
      setMessage(`Could not read the inbox${error instanceof Error ? `: ${error.message}` : '.'}`);
      return;
    }
    try {
      const res = await runImport();
      setMessage(res ? describeSmsImport(res) : describeSmsImport(null));
    } catch {
      setMessage('Upload failed. The messages stay on this phone and are retried when you reopen the app.');
    }
  };

  const backfill = async () => {
    if (!(await ensureConsent('sms'))) return;
    cancelledRef.current = false;
    setBusy(true);
    setProgress({ scanned: 0, total: 0, imported: 0, duplicates: 0, ignored: 0, review: 0 });
    setMessage('Reading your inbox…');

    try {
      if (typeof LifeOSAndroidBridge.backfillSmsChunk !== 'function') {
        await runLegacyBackfill(selectedRange.days);
        return;
      }

      const sinceMillis =
        selectedRange.days > 0 ? Math.max(0, Date.now() - selectedRange.days * 86_400_000) : 0;
      let cursorDate = 0;
      let cursorId = 0;
      let total = 0;
      let scanned = 0;
      let hasMore = true;
      let chunkIndex = 0;
      let ranImport = false;
      let offline = false;
      let totals: SmsIngestResult = { imported: 0, duplicates: 0, ignored: 0, review: 0 };

      while (hasMore && !cancelledRef.current) {
        let chunk;
        try {
          chunk = await LifeOSAndroidBridge.backfillSmsChunk({
            sinceMillis,
            cursorDate,
            cursorId,
            maxScan: 500,
            maxCandidates: 200,
            includeTotal: chunkIndex === 0,
          });
        } catch (error) {
          if (chunkIndex === 0 && isUnimplementedError(error)) {
            await runLegacyBackfill(selectedRange.days);
            return;
          }
          setMessage(`Could not read the inbox${error instanceof Error ? `: ${error.message}` : '.'}`);
          return;
        }

        if (chunkIndex === 0 && typeof chunk.totalInRange === 'number') {
          total = chunk.totalInRange;
        }
        scanned += chunk.scanned;
        const sameCursor =
          chunkIndex > 0 && chunk.nextCursorDate === cursorDate && chunk.nextCursorId === cursorId;
        cursorDate = chunk.nextCursorDate;
        cursorId = chunk.nextCursorId;
        hasMore = chunk.hasMore && chunk.scanned > 0 && !sameCursor;
        chunkIndex++;

        setProgress({ scanned, total, ...totals });

        if (chunk.queued > 0) {
          ranImport = true;
          try {
            const res = await runImport();
            if (!res) {
              offline = true;
              break;
            }
            totals = addTotals(totals, res);
            setProgress({ scanned, total, ...totals });
          } catch {
            setMessage(
              'Upload failed. The messages stay on this phone and are retried when you reopen the app.',
            );
            return;
          }
        }
      }

      if (!ranImport && !offline && !cancelledRef.current) {
        try {
          const res = await runImport();
          if (!res) {
            offline = true;
          } else {
            totals = addTotals(totals, res);
          }
        } catch {
          setMessage(
            'Upload failed. The messages stay on this phone and are retried when you reopen the app.',
          );
          return;
        }
      }

      if (offline) {
        setMessage(describeSmsImport(null));
      } else if (cancelledRef.current) {
        setMessage(`Stopped after scanning ${scanned} messages. ${describeSmsImport(totals)}`);
      } else {
        setMessage(`Scanned ${scanned} messages. ${describeSmsImport(totals)}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const percent =
    progress && progress.total > 0 ? Math.min(100, Math.round((progress.scanned / progress.total) * 100)) : null;

  return (
    <div className="basis-full space-y-2">
      <div role="radiogroup" aria-label="SMS import range" className="flex flex-wrap gap-1.5">
        {BACKFILL_RANGES.map((option) => {
          const active = option.id === rangeId;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={busy}
              onClick={() => setRangeId(option.id)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                active
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'border-border bg-secondary/40 text-ink-3 hover:text-ink-1'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          className="min-h-12 gap-1.5"
          disabled={!user || !hasSmsPermission || busy}
          onClick={() => void backfill()}
        >
          <History className="size-3.5" />
          {selectedRange.buttonLabel}
        </Button>

        {busy && (
          <Button
            size="sm"
            variant="ghost"
            className="min-h-12 gap-1.5"
            onClick={() => {
              cancelledRef.current = true;
            }}
          >
            <Square className="size-3.5" />
            Stop
          </Button>
        )}
      </div>

      {busy && progress && (
        <div className="space-y-1">
          <div
            role="progressbar"
            aria-label="SMS sync progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent ?? undefined}
            className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
          >
            <div
              className="h-full bg-primary transition-[width] duration-200"
              style={{ width: `${percent ?? 100}%` }}
            />
          </div>
          <p className="text-[11px] text-ink-3">
            {progress.total > 0
              ? `Scanning ${progress.scanned} of ${progress.total} messages (${percent}%)`
              : `Scanned ${progress.scanned} messages`}
            {progress.imported > 0 || progress.duplicates > 0
              ? ` · ${progress.imported} added · ${progress.duplicates} skipped`
              : ''}
          </p>
        </div>
      )}

      <p role="status" aria-live="polite" className="text-[11px] text-ink-3">
        {message ??
          (hasSmsPermission
            ? 'Bank SMS are parsed on this phone, deduplicated automatically, and financial messages help improve SMS reading.'
            : 'Allow Bank SMS first to import past messages.')}
      </p>
      <SmsReviewLink always />
    </div>
  );
}
