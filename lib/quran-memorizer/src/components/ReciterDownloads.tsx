import React from 'react';
import { Check, Download, Trash2 } from 'lucide-react';
import type { Reciter } from '../types/quran';
import { SURAHS } from '../services/quranData';
import { getAyahAudioUrl } from '../services/quranApi';
import { useMediaDownload } from '../../../../src/hooks/useMediaDownload';
import { QURAN_AUDIO_CACHE } from '../../../../src/lib/mediaCache';

export const surahAudioUrls = (subfolder: string, surahNumber: number) =>
  Array.from({ length: SURAHS[surahNumber - 1]?.versesCount ?? 0 }, (_, i) =>
    getAyahAudioUrl(subfolder, surahNumber, i + 1));

function Row({ label, urls }: { label: string; urls: string[] }) {
  const files = useMediaDownload(QURAN_AUDIO_CACHE, urls);
  const complete = files.saved === files.total;
  const percent = files.total ? Math.floor((files.saved / files.total) * 100) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={complete && !files.busy}
          onClick={() => (files.busy ? files.cancel() : void files.start())}
          className="flex min-h-12 flex-1 items-center gap-2 rounded-2xl border border-border bg-secondary px-3 text-sm font-bold"
        >
          {complete ? <Check className="size-4 text-emerald-600" /> : <Download className="size-4" />}
          <span className="flex-1 text-right">{label}</span>
          <span className="text-xs tabular-nums text-muted-foreground">
            {complete ? 'محفوظ' : files.busy ? `إيقاف · ${percent}%` : files.saved > 0 ? `${percent}%` : ''}
          </span>
        </button>
        {files.saved > 0 && !files.busy && (
          <button
            type="button"
            aria-label={`حذف: ${label}`}
            onClick={() => void files.remove()}
            className="flex size-12 shrink-0 items-center justify-center rounded-2xl text-muted-foreground"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {files.error && (
        <p role="alert" className="text-xs text-red-600">تعذر إكمال التحميل. أعد المحاولة للمتابعة من حيث توقف.</p>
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
  const surah = React.useMemo(() => surahAudioUrls(reciter.subfolder, surahNumber), [reciter.subfolder, surahNumber]);
  const all = React.useMemo(
    () => SURAHS.flatMap((s) => surahAudioUrls(reciter.subfolder, s.id)),
    [reciter.subfolder],
  );
  if (typeof caches === 'undefined') return null;

  return (
    <div role="group" aria-label="الاستماع بدون إنترنت" className="space-y-2">
      <p className="text-xs font-bold text-muted-foreground">الاستماع بدون إنترنت</p>
      <Row label={`تحميل سورة ${surahName}`} urls={surah} />
      <Row label="تحميل المصحف كاملاً" urls={all} />
      <p className="text-[11px] text-muted-foreground">
        المصحف كامل حجمه كبير وقد يتجاوز جيجابايت. يُنصح بشبكة واي فاي وإبقاء التطبيق مفتوحاً.
      </p>
    </div>
  );
};
