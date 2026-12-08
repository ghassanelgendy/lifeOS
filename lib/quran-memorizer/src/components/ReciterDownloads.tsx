import React, { useEffect } from 'react';
import { Check, Download, Square, Trash2 } from 'lucide-react';
import type { Reciter } from '../types/quran';
import { RECITERS, SURAHS } from '../services/quranData';
import {
  TOTAL_MUSHAF_AYAHS,
  useQuranAudioIndex,
  verifySurahAudioCache,
} from '../services/quranAudioIndex';
import {
  cancelDownload,
  getSurahAudioUrls,
  mushafDownloadKey,
  removeDownloadedAudio,
  startManualDownload,
  surahDownloadKey,
  useQuranDownloadState,
  type QuranDownloadTarget,
} from '../services/quranAudioDownloader';

export const surahAudioUrls = (subfolder: string, surahNumber: number) =>
  getSurahAudioUrls(subfolder, surahNumber);

function formatTargetLabel(target: QuranDownloadTarget): string {
  const reciterName = RECITERS.find((r) => r.subfolder === target.subfolder)?.name ?? target.subfolder;
  if (target.kind === 'mushaf') {
    return `المصحف كاملاً · ${reciterName}`;
  }
  const surahName = SURAHS[target.surahNumber - 1]?.name ?? String(target.surahNumber);
  return `سورة ${surahName} · ${reciterName}`;
}

function Row({
  label,
  target,
  saved,
  total,
}: {
  label: string;
  target: QuranDownloadTarget;
  saved: number;
  total: number;
}) {
  const downloads = useQuranDownloadState();
  const key = target.kind === 'surah'
    ? surahDownloadKey(target.subfolder, target.surahNumber)
    : mushafDownloadKey(target.subfolder);
  const busy = downloads.activeKey === key;
  const otherManualBusy =
    downloads.activeKey !== null && downloads.activeKey !== key && downloads.mode === 'manual';
  const effectiveSaved = busy ? Math.max(saved, downloads.saved) : saved;
  const complete = total > 0 && effectiveSaved >= total;
  const percent = total ? Math.floor((effectiveSaved / total) * 100) : 0;
  const error = downloads.errors[key] ?? '';

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={(complete && !busy) || otherManualBusy}
          onClick={() => (busy ? cancelDownload(key) : void startManualDownload(target))}
          className="flex min-h-12 flex-1 items-center gap-2 rounded-2xl border border-border bg-secondary px-3 text-sm font-bold disabled:opacity-60"
        >
          {complete ? <Check className="size-4 text-emerald-600" /> : <Download className="size-4" />}
          <span className="flex-1 text-right">{label}</span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {complete
              ? 'محفوظ'
              : busy
                ? `إيقاف · ${percent}%`
                : effectiveSaved > 0
                  ? `${percent}%`
                  : ''}
          </span>
        </button>
        {effectiveSaved > 0 && !busy && (
          <button
            type="button"
            aria-label={`حذف: ${label}`}
            onClick={() => void removeDownloadedAudio(target)}
            className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-muted-foreground"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error.includes('storage space')
            ? 'لا توجد مساحة تخزين كافية على هذا الجهاز.'
            : 'تعذر إكمال التحميل. أعد المحاولة للمتابعة من حيث توقف.'}
        </p>
      )}
    </div>
  );
}

/** Saves the chosen reciter's audio on the device: this surah, or the whole Mushaf. */
export const ReciterDownloads: React.FC<{ reciter: Reciter; surahNumber: number; surahName: string }> = ({
  reciter,
  surahNumber,
  surahName,
}) => {
  const index = useQuranAudioIndex();
  const downloads = useQuranDownloadState();

  // Re-verify only the currently viewed surah when the download list opens or target changes.
  useEffect(() => {
    void verifySurahAudioCache(reciter.subfolder, surahNumber);
  }, [reciter.subfolder, surahNumber]);

  if (typeof caches === 'undefined') return null;

  const surahTotal = SURAHS[surahNumber - 1]?.versesCount ?? 0;
  const surahSaved = index.getSurahSavedCount(reciter.subfolder, surahNumber);
  const mushafSaved = index.getMushafSavedCount(reciter.subfolder);

  const activeTarget = downloads.activeTarget;
  const activeKey = downloads.activeKey;
  const activePercent =
    activeTarget && downloads.total > 0 ? Math.floor((downloads.saved / downloads.total) * 100) : 0;
  const activeLabel = activeTarget ? formatTargetLabel(activeTarget) : '';

  return (
    <div role="group" aria-label="الاستماع بدون إنترنت" className="space-y-2">
      <p className="text-xs font-bold text-muted-foreground">الاستماع بدون إنترنت</p>

      {activeKey && activeTarget && (
        <div
          data-testid="active-quran-download"
          className="space-y-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 text-right">
              <p className="truncate text-xs font-extrabold text-foreground">
                {downloads.mode === 'auto' ? `تحميل تلقائي · ${activeLabel}` : `جاري تحميل ${activeLabel}`}
              </p>
              <p className="text-[11px] tabular-nums text-muted-foreground">
                {activePercent}% ({downloads.saved}/{downloads.total})
              </p>
            </div>
            <button
              type="button"
              onClick={() => cancelDownload(activeKey)}
              aria-label={`إيقاف تحميل ${activeLabel}`}
              className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl border border-border bg-secondary px-2.5 text-xs font-bold text-foreground"
            >
              <Square className="size-3 fill-current" aria-hidden />
              <span>إيقاف</span>
            </button>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${Math.min(100, activePercent)}%` }}
            />
          </div>
        </div>
      )}

      <Row
        label={`تحميل سورة ${surahName}`}
        target={{ kind: 'surah', subfolder: reciter.subfolder, surahNumber }}
        saved={surahSaved}
        total={surahTotal}
      />
      <Row
        label="تحميل المصحف كاملاً"
        target={{ kind: 'mushaf', subfolder: reciter.subfolder }}
        saved={mushafSaved}
        total={TOTAL_MUSHAF_AYAHS}
      />

      {downloads.autoQuotaExceeded && (
        <p role="alert" data-testid="auto-quota-alert" className="text-xs text-red-600">
          توقف التحميل التلقائي لهذه الجلسة لعدم توفر مساحة تخزين كافية على الجهاز.
        </p>
      )}

      <p className="text-[11px] text-muted-foreground">
        المصحف كامل حجمه كبير وقد يتجاوز جيجابايت. يُنصح بشبكة واي فاي وإبقاء التطبيق مفتوحاً.
      </p>
    </div>
  );
};
