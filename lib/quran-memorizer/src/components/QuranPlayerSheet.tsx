import React from 'react';
import { Pause, Play, SkipBack, SkipForward, Sparkles, Square, X } from 'lucide-react';
import type { Reciter, RepeatSettings } from '../types/quran';
import { RECITERS } from '../services/quranData';
import { ReciterDownloads } from './ReciterDownloads';

interface QuranPlayerSheetProps {
  surahName: string;
  surahNumber: number;
  sleepMinutes: number;
  onSetSleepTimer: (minutes: number) => void;
  versesCount: number;
  startAyah: number;
  endAyah: number;
  onChangeRange: (startAyah: number, endAyah: number) => void;
  reciter: Reciter;
  onSelectReciter: (reciter: Reciter) => void;
  isPlaying: boolean;
  currentAyahIndex: number;
  currentVerseRepeat: number;
  currentRangeLoop: number;
  playbackRate: number;
  repeatSettings: RepeatSettings;
  onChangeRepeatSettings: (settings: RepeatSettings) => void;
  onTogglePlayPause: () => void;
  onStop: () => void;
  onNext: () => void;
  onPrev: () => void;
  onChangeSpeed: (speed: number) => void;
  onClose: () => void;
}

const FIELD =
  'min-h-12 w-full rounded-2xl border border-border bg-secondary px-3 text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500';

function Chips({ label, options, value, format, onChange }: {
  label: string;
  options: number[];
  value: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="space-y-2">
      <p className="text-xs font-bold text-muted-foreground">{label}</p>
      <div data-hscroll className="no-scrollbar flex gap-2 overflow-x-auto">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`min-h-11 min-w-14 flex-1 shrink-0 whitespace-nowrap rounded-full border px-3 text-sm font-bold transition-colors ${
              value === option
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-border bg-secondary text-foreground'
            }`}
          >
            {format(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The player: transport controls, ayah range, reciter, repeats, pause and speed. */
export const QuranPlayerSheet: React.FC<QuranPlayerSheetProps> = ({
  surahName,
  surahNumber,
  sleepMinutes,
  onSetSleepTimer,
  versesCount,
  startAyah,
  endAyah,
  onChangeRange,
  reciter,
  onSelectReciter,
  isPlaying,
  currentAyahIndex,
  currentVerseRepeat,
  currentRangeLoop,
  playbackRate,
  repeatSettings,
  onChangeRepeatSettings,
  onTogglePlayPause,
  onStop,
  onNext,
  onPrev,
  onChangeSpeed,
  onClose,
}) => {
  const update = (patch: Partial<RepeatSettings>) => onChangeRepeatSettings({ ...repeatSettings, ...patch });
  const ayahs = Array.from({ length: versesCount }, (_, i) => i + 1);
  const cumulative = !!repeatSettings.cumulativeMemorizationMode;
  const round = 'flex shrink-0 items-center justify-center rounded-full transition-transform active:scale-90';

  return (
    <div
      className="fixed inset-0 z-[10002] flex items-end justify-center bg-black/60 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="مشغل التلاوة"
        dir="rtl"
        data-lifeos-modal
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[2rem] border-t border-border bg-card text-right text-foreground shadow-2xl animate-in slide-in-from-bottom duration-300 ease-out font-arabic-title"
      >
        <div className="shrink-0 space-y-3 px-5 pt-3">
          <div className="mx-auto h-1.5 w-12 rounded-full bg-muted-foreground/30" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-extrabold">
                سورة {surahName} · آية {currentAyahIndex}
              </h3>
              <p className="truncate text-xs text-muted-foreground">
                {reciter.name}
                {repeatSettings.verseRepeats > 1 && ` · تكرار ${currentVerseRepeat}/${repeatSettings.verseRepeats}`}
                {repeatSettings.rangeRepeats > 1 && ` · المقطع ${currentRangeLoop}/${repeatSettings.rangeRepeats}`}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label="إغلاق" className={`${round} size-11 bg-secondary`}>
              <X className="size-4" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-4 border-b border-border/60 pb-4">
            <button type="button" onClick={onStop} aria-label="إيقاف" className={`${round} size-12 text-muted-foreground`}>
              <Square className="size-4 fill-current" />
            </button>
            <button type="button" onClick={onPrev} aria-label="الآية السابقة" className={`${round} size-12 bg-secondary`}>
              <SkipForward className="size-5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
              className={`${round} size-16 bg-emerald-600 text-white shadow-md`}
            >
              {isPlaying ? <Pause className="size-7 fill-current" /> : <Play className="size-7 fill-current" />}
            </button>
            <button type="button" onClick={onNext} aria-label="الآية التالية" className={`${round} size-12 bg-secondary`}>
              <SkipBack className="size-5" />
            </button>
            {/* Balances the stop button so play stays centred. */}
            <span className="size-12 shrink-0" aria-hidden />
          </div>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 pt-4 pb-[calc(1.25rem+var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-2">
              <span className="text-xs font-bold text-muted-foreground">من الآية</span>
              <select
                className={FIELD}
                value={startAyah}
                onChange={(e) => {
                  const start = Number(e.target.value);
                  onChangeRange(start, Math.max(start, endAyah));
                }}
              >
                {ayahs.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="space-y-2">
              <span className="text-xs font-bold text-muted-foreground">إلى الآية</span>
              <select className={FIELD} value={endAyah} onChange={(e) => onChangeRange(startAyah, Number(e.target.value))}>
                {ayahs.slice(startAyah - 1).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-2">
            <span className="text-xs font-bold text-muted-foreground">القارئ</span>
            <select
              className={FIELD}
              value={reciter.id}
              onChange={(e) => {
                const found = RECITERS.find((r) => r.id === e.target.value);
                if (found) onSelectReciter(found);
              }}
            >
              {RECITERS.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </label>

          <ReciterDownloads reciter={reciter} surahNumber={surahNumber} surahName={surahName} />

          <Chips label="مؤقت النوم" options={[0, 10, 20, 30, 60]} value={sleepMinutes}
            format={(n) => (n === 0 ? 'بدون' : `${n}د`)} onChange={onSetSleepTimer} />

          <button
            type="button"
            aria-pressed={!!repeatSettings.continueToNextSurah}
            onClick={() => update({ continueToNextSurah: !repeatSettings.continueToNextSurah })}
            className={`min-h-12 w-full rounded-2xl border px-3 text-right text-sm font-extrabold transition-colors ${
              repeatSettings.continueToNextSurah ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-border bg-secondary'
            }`}
          >
            متابعة التلاوة إلى السورة التالية
          </button>

          <Chips label="تكرار كل آية" options={[1, 2, 3, 5, 7, 10, 20]} value={repeatSettings.verseRepeats}
            format={(n) => `${n}×`} onChange={(verseRepeats) => update({ verseRepeats })} />
          <Chips label="تكرار المقطع" options={[1, 2, 3, 5, 10]} value={repeatSettings.rangeRepeats}
            format={(n) => `${n}×`} onChange={(rangeRepeats) => update({ rangeRepeats })} />
          <Chips label="السكوت للتسميع" options={[0, 1, 2, 3, 5, 8]} value={repeatSettings.delaySeconds}
            format={(n) => (n === 0 ? 'بدون' : `${n}ث`)} onChange={(delaySeconds) => update({ delaySeconds })} />
          <Chips label="سرعة التلاوة" options={[0.75, 1, 1.25, 1.5]} value={playbackRate}
            format={(n) => `${n}x`} onChange={onChangeSpeed} />

          <button
            type="button"
            aria-pressed={cumulative}
            onClick={() =>
              update(
                cumulative
                  ? { cumulativeMemorizationMode: false, blindMode: false }
                  : { verseRepeats: 3, delaySeconds: 4, cumulativeMemorizationMode: true, blindMode: true },
              )
            }
            className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-right transition-colors ${
              cumulative ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-border bg-secondary'
            }`}
          >
            <Sparkles className="size-5 shrink-0" />
            <span>
              <span className="block text-sm font-extrabold">طريقة الحفظ التراكمي</span>
              <span className="block text-[11px] opacity-80">
                تكرار الآية 3 مرات، ثم سكوت للتسميع، ثم ربط من أول المقطع
              </span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
