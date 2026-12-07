import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type { EngineEvent, WordRef } from '@tilawa/core';
import type { Ayah, SheikhHalqahNote } from '../types/quran';
import { SURAHS } from '../services/quranData';
import { fetchSurahVerses } from '../services/quranApi';
import { useI18n } from '../../../../src/lib/i18n';
import {
  clearTilawaCache,
  formatTilawaErrorClass,
  formatTilawaFailure,
  formatTrackerState,
  getOrCreateTilawaEngine,
  inspectTilawaCache,
  isSameWord,
  isWordBeforeOrEqual,
  loadTilawaWebModule,
  mergeCheckerEvent,
  prepareTilawaMicSync,
  splitAyahWords,
  type LoadProgress,
  type Microphone,
  type RecitationMistake,
  type TilawaCacheSummary,
  type TilawaModelInfo,
  type TilawaSession,
  type TilawaTierPreference,
  type TrackerState,
} from '../../../../src/lib/tilawaRecitation';

interface TilawaRecitationViewProps {
  selectedSurah: number;
  startAyah: number;
  endAyah: number;
  onSelectSurah: (surahNum: number) => void;
  onStartAyahChange: (ayah: number) => void;
  onEndAyahChange: (ayah: number) => void;
  onCreateHalqahNote?: (note: SheikhHalqahNote) => void;
  onGradeVerse?: (grade: 'again' | 'hard' | 'good' | 'easy') => void;
}

const TIER_STORAGE_KEY = 'lifeos_tilawa_tier_v1';

export const TilawaRecitationView: React.FC<TilawaRecitationViewProps> = ({
  selectedSurah,
  startAyah,
  endAyah,
  onSelectSurah,
  onStartAyahChange,
  onEndAyahChange,
  onCreateHalqahNote,
  onGradeVerse,
}) => {
  const { lang: language } = useI18n();
  const isEn = language === 'en';
  const isEg = language === 'ar-EG';

  const L = useMemo(
    () => ({
      title: isEn ? 'Live Offline Recitation' : isEg ? 'تسميع مباشر أوفلاين' : 'التسميع المباشر دون إنترنت',
      subtitle: isEn
        ? 'On-device AI listens word-by-word and flags memorization mistakes privately.'
        : isEg
          ? 'الذكاء الاصطناعي على جهازك بيتابعك كلمة بكلمة ويكشف الأخطاء أوفلاين 100%.'
          : 'يتتبع تلاوتك كلمةً بكلمة ويكشف أخطاء الحفظ محلياً على جهازك دون إرسال الصوت.',
      memorizeMode: isEn ? 'Memorize Passage' : isEg ? 'تسميع آيات محددة' : 'تسميع مقطع محدد',
      freeMode: isEn ? 'Free Recitation' : isEg ? 'تلاوة حرة' : 'تلاوة حرة',
      surah: isEn ? 'Surah' : 'السورة',
      fromAyah: isEn ? 'From' : 'من آية',
      toAyah: isEn ? 'To' : 'إلى آية',
      blindOn: isEn ? 'Hide Words' : isEg ? 'إخفاء الكلمات' : 'إخفاء الكلمات',
      blindOff: isEn ? 'Show Words' : isEg ? 'إظهار الكلمات' : 'إظهار الكلمات',
      start: isEn ? 'Start Reciting' : isEg ? 'ابدأ التسميع' : 'بدء التسميع',
      stop: isEn ? 'Stop' : isEg ? 'إيقاف' : 'إيقاف',
      loading: isEn ? 'Preparing engine…' : isEg ? 'جاري تجهيز المحرك…' : 'جارٍ تهيئة المحرك…',
      cancel: isEn ? 'Cancel' : 'إلغاء',
      cachedReady: isEn ? 'Cached offline • 100% on-device' : isEg ? 'محفوظ أوفلاين • 100% على جهازك' : 'محفوظ محلياً • يعمل دون إنترنت 100%',
      notCached: isEn ? 'One-time model download, then 100% offline' : isEg ? 'تنزيل مرة واحدة وبعدها شغال أوفلاين 100%' : 'تنزيل لمرة واحدة ثم يعمل دون إنترنت 100%',
      tierAuto: isEn ? 'Auto' : 'تلقائي',
      tierFull: isEn ? 'Full (68 MB)' : 'كامل (68MB)',
      tierLite: isEn ? 'Lite (25 MB)' : 'خفيف (25MB)',
      mistakesTitle: isEn ? 'Memorization Mistakes' : isEg ? 'أخطاء التسميع' : 'أخطاء الحفظ المكتشفة',
      noMistakes: isEn ? 'No mistakes detected so far' : isEg ? 'مفيش أخطاء لحد دلوقتي، عاش!' : 'لا توجد أخطاء حتى الآن، أحسنت!',
      selfCorrected: isEn ? 'Self-corrected' : isEg ? 'صلّحتها بنفسك' : 'تم التصحيح ذاتياً',
      suspected: isEn ? 'Checking…' : isEg ? 'بيراجع…' : 'قيد التحقق…',
      confirmed: isEn ? 'Confirmed' : 'مؤكد',
      saveNote: isEn ? 'Save to Halqah Notes' : isEg ? 'حفظ الأخطاء في الملاحظات' : 'حفظ في ملاحظات التسميع',
      savedNote: isEn ? 'Saved to Notes ✓' : isEg ? 'اتحفظت في الملاحظات ✓' : 'تم الحفظ في الملاحظات ✓',
      gradeGood: isEn ? 'Mark Reviewed' : isEg ? 'تسجيل المراجعة' : 'تسجيل إتمام المراجعة',
      graded: isEn ? 'Logged ✓' : 'تم التسجيل ✓',
      reset: isEn ? 'Reset' : 'إعادة',
      freeHint: isEn
        ? 'Start reciting from any Surah — Tilawa will automatically detect and follow your verses.'
        : isEg
          ? 'ابدأ القراءة من أي سورة وتلاوة هتتعرف على مكانك وتتابعك تلقائياً كلمة بكلمة.'
          : 'ابدأ التلاوة من أي سورة وسيتعرف المحرك تلقائياً على الآيات ويتابعك كلمةً بكلمة.',
      stageModel: isEn ? 'Downloading ONNX model' : 'جاري تنزيل نموذج التلاوة',
      stageRef: isEn ? 'Downloading Quran reference' : 'جاري تنزيل فهرس القرآن',
      stageWarmup: isEn ? 'Warming up ONNX runtime…' : 'جاري تجهيز محرك ONNX…',
      clearCacheTitle: isEn ? 'Clear cached ONNX model' : 'حذف النموذج المحفوظ محلياً',
      peekHint: isEn ? 'Tap any blurred word to peek' : isEg ? 'اضغط على أي كلمة مخفية عشان تشوفها' : 'اضغط على أي كلمة مخفية لعرضها',
      ayahLabel: isEn ? 'Ayah' : 'آية',
    }),
    [isEn, isEg],
  );

  const [mode, setMode] = useState<'memorization' | 'free'>('memorization');
  const [blindMode, setBlindMode] = useState(false);
  const [peekedWords, setPeekedWords] = useState<Set<string>>(() => new Set());
  const [tier, setTier] = useState<TilawaTierPreference>(() => {
    try {
      const saved = localStorage.getItem(TIER_STORAGE_KEY);
      if (saved === 'auto' || saved === 'full' || saved === 'lite') return saved;
    } catch {}
    return 'auto';
  });

  const [cacheInfo, setCacheInfo] = useState<TilawaCacheSummary | null>(null);
  const [modelInfo, setModelInfo] = useState<TilawaModelInfo | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'listening' | 'stopping'>('idle');
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [trackerState, setTrackerState] = useState<TrackerState | null>(null);
  const [currentWord, setCurrentWord] = useState<WordRef | null>(null);
  const [furthestWord, setFurthestWord] = useState<WordRef | null>(null);
  const [mistakes, setMistakes] = useState<RecitationMistake[]>([]);
  const [micLevelDb, setMicLevelDb] = useState<number>(-60);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noteSaved, setNoteSaved] = useState(false);
  const [reviewGraded, setReviewGraded] = useState(false);

  // Verse text for display (memorization surah or dynamically detected free-recitation surah)
  const [displaySurah, setDisplaySurah] = useState<number>(selectedSurah);
  const [verses, setVerses] = useState<Ayah[]>([]);
  const [loadingVerses, setLoadingVerses] = useState(false);

  const webModRef = useRef<typeof import('@tilawa/core/web') | null>(null);
  const sessionRef = useRef<TilawaSession | null>(null);
  const micRef = useRef<Microphone | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Preload the `@tilawa/core/web` JS module (lightweight) so `prepareMicrophone()` can run synchronously on tap (iOS Safari requirement).
  useEffect(() => {
    let mounted = true;
    void loadTilawaWebModule()
      .then((mod) => {
        if (mounted) webModRef.current = mod;
      })
      .catch(() => {});
    void inspectTilawaCache().then((summary) => {
      if (mounted) setCacheInfo(summary);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Keep displaySurah synced to selectedSurah in memorization mode
  useEffect(() => {
    if (mode === 'memorization') {
      setDisplaySurah(selectedSurah);
    }
  }, [mode, selectedSurah]);

  // Fetch verses for the displayed surah (uses IndexedDB offline cache automatically)
  useEffect(() => {
    let cancelled = false;
    setLoadingVerses(true);
    void fetchSurahVerses(displaySurah)
      .then((list) => {
        if (!cancelled) setVerses(list);
      })
      .catch(() => {
        if (!cancelled) setVerses([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingVerses(false);
      });
    return () => {
      cancelled = true;
    };
  }, [displaySurah]);

  // Cleanup microphone & session on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      const mic = micRef.current;
      const session = sessionRef.current;
      micRef.current = null;
      sessionRef.current = null;
      if (mic) void mic.stop().catch(() => {});
      if (session) session.dispose();
    };
  }, []);

  const currentSurahMeta = useMemo(
    () => SURAHS.find((s) => s.id === (mode === 'memorization' ? selectedSurah : displaySurah)) ?? SURAHS[0],
    [mode, selectedSurah, displaySurah],
  );

  const visibleVerses = useMemo(() => {
    if (mode === 'memorization') {
      return verses.filter((v) => v.numberInSurah >= startAyah && v.numberInSurah <= endAyah);
    }
    if (!currentWord) return verses.slice(0, 7);
    const from = Math.max(1, currentWord.ayah - 1);
    const to = currentWord.ayah + 5;
    return verses.filter((v) => v.numberInSurah >= from && v.numberInSurah <= to);
  }, [mode, verses, startAyah, endAyah, currentWord]);

  const handleEngineEvent = useCallback(
    (ev: EngineEvent) => {
      if (ev.type === 'position') {
        setTrackerState(ev.state);
        const top = ev.observed[0]?.word ?? ev.expected ?? null;
        if (top) {
          setCurrentWord(top);
          setFurthestWord((prev) => {
            if (!prev) return top;
            if (prev.surah !== top.surah) return top;
            return isWordBeforeOrEqual(prev, top) ? top : prev;
          });
          if (mode === 'free') {
            setDisplaySurah((prev) => (prev !== top.surah ? top.surah : prev));
          }
        }
      } else if (ev.type === 'checker') {
        setMistakes((prev) => mergeCheckerEvent(prev, ev));
      }
    },
    [mode],
  );

  const handleStart = async () => {
    if (status !== 'idle') return;
    setErrorMsg(null);
    setNoteSaved(false);
    setReviewGraded(false);
    setMistakes([]);
    setCurrentWord(null);
    setFurthestWord(null);
    setTrackerState(null);
    setPeekedWords(new Set());

    // CRITICAL for iOS Safari / Capacitor WKWebView: acquire AudioContext & mic synchronously in the tap handler.
    const prepared = prepareTilawaMicSync(webModRef.current);

    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('loading');
    setProgress(null);

    try {
      const engine = await getOrCreateTilawaEngine({
        tier,
        signal: controller.signal,
        onProgress: (p) => setProgress(p),
      });
      setModelInfo(engine.model);
      void inspectTilawaCache().then(setCacheInfo);

      const session =
        mode === 'memorization'
          ? engine.startMemorization(
              { surah: selectedSurah, fromAyah: startAyah, toAyah: endAyah },
              { confirm: { after: 'next-word' } },
            )
          : engine.startFreeRecitation({ confirm: { after: 'next-word' } });

      sessionRef.current = session;
      session.subscribe(handleEngineEvent);

      const mic = await engine.listen(session, {
        prepared,
        vad: false,
        onLevel: (db) => setMicLevelDb(db),
        onError: (err) => {
          setErrorMsg(formatTilawaFailure(err, language));
        },
      });
      micRef.current = mic;
      setStatus('listening');
      setProgress(null);
    } catch (err) {
      prepared?.release();
      if (sessionRef.current) {
        sessionRef.current.dispose();
        sessionRef.current = null;
      }
      setErrorMsg(formatTilawaFailure(err, language));
      setStatus('idle');
      setProgress(null);
    } finally {
      abortRef.current = null;
    }
  };

  const handleStop = async () => {
    if (status === 'loading') {
      abortRef.current?.abort();
      setStatus('idle');
      setProgress(null);
      return;
    }
    if (status !== 'listening') return;
    setStatus('stopping');
    try {
      if (micRef.current) {
        const finalEvents = await micRef.current.stop();
        finalEvents.forEach(handleEngineEvent);
        micRef.current = null;
      } else if (sessionRef.current) {
        const finalEvents = await sessionRef.current.end();
        finalEvents.forEach(handleEngineEvent);
      }
    } catch (err) {
      setErrorMsg(formatTilawaFailure(err, language));
    } finally {
      sessionRef.current?.dispose();
      sessionRef.current = null;
      setMicLevelDb(-60);
      setStatus('idle');
    }
  };

  const handleReset = () => {
    setMistakes([]);
    setCurrentWord(null);
    setFurthestWord(null);
    setTrackerState(null);
    setPeekedWords(new Set());
    setNoteSaved(false);
    setReviewGraded(false);
    setErrorMsg(null);
  };

  const handleTierChange = (nextTier: TilawaTierPreference) => {
    setTier(nextTier);
    try {
      localStorage.setItem(TIER_STORAGE_KEY, nextTier);
    } catch {}
  };

  const handleClearCache = async () => {
    if (status !== 'idle') return;
    await clearTilawaCache();
    setModelInfo(null);
    setCacheInfo(await inspectTilawaCache());
  };

  const mistakeByWordKey = useMemo(() => {
    const map = new Map<string, RecitationMistake>();
    for (const m of mistakes) {
      if (m.state === 'uncertain') continue;
      const key = `${m.location.surah}:${m.location.ayah}:${m.location.word}`;
      const existing = map.get(key);
      if (!existing || m.state === 'confirmed') {
        map.set(key, m);
      }
    }
    return map;
  }, [mistakes]);

  const confirmedMistakes = useMemo(
    () => mistakes.filter((m) => m.state === 'confirmed' || m.state === 'suspected'),
    [mistakes],
  );

  const findWordText = useCallback(
    (loc: WordRef): string | null => {
      const ayah = verses.find((v) => v.surahNumber === loc.surah && v.numberInSurah === loc.ayah);
      if (!ayah) return null;
      const tokens = splitAyahWords(ayah.textUthmani);
      return tokens.find((t) => t.index === loc.word)?.text ?? null;
    },
    [verses],
  );

  const handleSaveNote = () => {
    if (!onCreateHalqahNote) return;
    const surahName = currentSurahMeta.name;
    const ayahRange =
      mode === 'memorization'
        ? `${startAyah} - ${endAyah}`
        : currentWord
          ? `${currentWord.ayah}`
          : '1';
    const confirmedOnly = mistakes.filter((m) => m.state === 'confirmed');
    const rating: SheikhHalqahNote['rating'] =
      confirmedOnly.length === 0
        ? 'mumtaz'
        : confirmedOnly.length <= 2
          ? 'jayyid_jiddan'
          : confirmedOnly.length <= 5
            ? 'jayyid'
            : 'yahatadj_tathbeet';
    const lines =
      confirmedOnly.length === 0
        ? 'تلاوة ممتازة بدون أخطاء محفوظة عبر محرك التسميع المحلي (Tilawa).'
        : confirmedOnly
            .map((m) => {
              const wordText = findWordText(m.location);
              const label = formatTilawaErrorClass(m.errorClass, 'ar');
              return `- آية ${m.location.ayah}${wordText ? ` («${wordText}»)` : ''}: ${label}`;
            })
            .join('\n');

    onCreateHalqahNote({
      id: `tilawa-${Date.now()}`,
      surahName,
      ayahRange,
      date: new Date().toISOString(),
      rating,
      mistakesNote: lines,
    });
    setNoteSaved(true);
  };

  // Normalize dBFS (-55..-5) to 0..100 for the live mic meter bar
  const meterPercent = status === 'listening' ? Math.max(4, Math.min(100, Math.round(((micLevelDb + 55) / 50) * 100))) : 0;

  const progressLabel =
    progress?.stage === 'model'
      ? L.stageModel
      : progress?.stage === 'reference'
        ? L.stageRef
        : progress?.stage === 'warmup'
          ? L.stageWarmup
          : L.loading;
  const progressPercent = progress ? Math.min(100, Math.round(progress.fraction * 100)) : 0;

  const maxAyahs = (SURAHS.find((s) => s.id === selectedSurah) ?? SURAHS[0]).versesCount;

  return (
    <div dir={isEn ? 'ltr' : 'rtl'} className="space-y-3.5 pb-10">
      {/* Compact Header & Offline Model Strip */}
      <div className="rounded-2xl border border-emerald-500/25 bg-card/85 p-3.5 shadow-sm space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-4 text-emerald-500 shrink-0" />
              <h2 className="text-sm font-bold text-foreground font-arabic-title truncate">{L.title}</h2>
            </div>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{L.subtitle}</p>
          </div>
          {cacheInfo?.hasModel && status === 'idle' && (
            <button
              type="button"
              data-compact-pill
              onClick={() => void handleClearCache()}
              title={L.clearCacheTitle}
              aria-label={L.clearCacheTitle}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border/60 text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors cursor-pointer"
            >
              <Trash2 className="size-3.5" />
            </button>
          )}
        </div>

        {/* Compact cache status + tier picker */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 px-2.5 py-1.5 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0">
            {cacheInfo?.hasModel ? (
              <ShieldCheck className="size-3.5 text-emerald-500 shrink-0" />
            ) : (
              <Download className="size-3.5 text-amber-500 shrink-0" />
            )}
            <span className="truncate font-medium text-foreground">
              {cacheInfo?.hasModel ? L.cachedReady : L.notCached}
            </span>
            {cacheInfo && cacheInfo.totalBytes > 0 && (
              <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                ({Math.round(cacheInfo.totalBytes / (1024 * 1024))} MB)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {(['auto', 'full', 'lite'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                data-compact-pill
                disabled={status !== 'idle'}
                onClick={() => handleTierChange(opt)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                  tier === opt
                    ? 'bg-emerald-600 text-white'
                    : 'bg-background/80 text-muted-foreground hover:text-foreground'
                }`}
              >
                {opt === 'auto' ? L.tierAuto : opt === 'full' ? L.tierFull : L.tierLite}
              </button>
            ))}
          </div>
        </div>

        {/* Mode Switcher + Passage Picker */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1">
          <button
            type="button"
            data-compact-pill
            disabled={status !== 'idle'}
            onClick={() => setMode('memorization')}
            className={`rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
              mode === 'memorization'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {L.memorizeMode}
          </button>
          <button
            type="button"
            data-compact-pill
            disabled={status !== 'idle'}
            onClick={() => setMode('free')}
            className={`rounded-lg py-1.5 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
              mode === 'free'
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {L.freeMode}
          </button>
        </div>

        {mode === 'memorization' && (
          <div className="grid grid-cols-12 gap-2 items-end">
            <label className="col-span-6 space-y-1">
              <span className="block text-[10px] font-semibold text-muted-foreground">{L.surah}</span>
              <select
                disabled={status !== 'idle'}
                value={selectedSurah}
                onChange={(e) => onSelectSurah(Number(e.target.value))}
                className="w-full h-9 rounded-xl border border-border/70 bg-background px-2.5 text-xs font-semibold text-foreground disabled:opacity-50"
              >
                {SURAHS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id}. {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="col-span-3 space-y-1">
              <span className="block text-[10px] font-semibold text-muted-foreground">{L.fromAyah}</span>
              <input
                type="number"
                min={1}
                max={maxAyahs}
                disabled={status !== 'idle'}
                value={startAyah}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(maxAyahs, Number(e.target.value) || 1));
                  onStartAyahChange(val);
                  if (val > endAyah) onEndAyahChange(val);
                }}
                className="w-full h-9 rounded-xl border border-border/70 bg-background px-2 text-center text-xs font-bold tabular-nums text-foreground disabled:opacity-50"
              />
            </label>

            <label className="col-span-3 space-y-1">
              <span className="block text-[10px] font-semibold text-muted-foreground">{L.toAyah}</span>
              <input
                type="number"
                min={startAyah}
                max={maxAyahs}
                disabled={status !== 'idle'}
                value={endAyah}
                onChange={(e) => {
                  const val = Math.max(startAyah, Math.min(maxAyahs, Number(e.target.value) || startAyah));
                  onEndAyahChange(val);
                }}
                className="w-full h-9 rounded-xl border border-border/70 bg-background px-2 text-center text-xs font-bold tabular-nums text-foreground disabled:opacity-50"
              />
            </label>
          </div>
        )}

        {/* Primary Mic Action Row */}
        <div className="flex items-center gap-2 pt-0.5">
          {status === 'idle' ? (
            <button
              type="button"
              data-haptic="selection"
              onClick={() => void handleStart()}
              className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-md active:scale-[0.98] transition-all cursor-pointer"
            >
              <Mic className="size-4" />
              <span>{L.start}</span>
            </button>
          ) : (
            <button
              type="button"
              data-haptic="selection"
              onClick={() => void handleStop()}
              disabled={status === 'stopping'}
              className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold shadow-md active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
            >
              {status === 'loading' || status === 'stopping' ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <MicOff className="size-4" />
              )}
              <span>{status === 'loading' ? L.cancel : L.stop}</span>
            </button>
          )}

          {mode === 'memorization' && (
            <button
              type="button"
              data-compact-pill
              onClick={() => setBlindMode((v) => !v)}
              className={`h-11 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                blindMode
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-border/70 bg-background text-muted-foreground hover:text-foreground'
              }`}
            >
              {blindMode ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              <span className="hidden sm:inline">{blindMode ? L.blindOff : L.blindOn}</span>
            </button>
          )}

          {(currentWord || mistakes.length > 0) && status === 'idle' && (
            <button
              type="button"
              data-compact-pill
              onClick={handleReset}
              title={L.reset}
              aria-label={L.reset}
              className="size-11 inline-flex items-center justify-center rounded-full border border-border/70 bg-background text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <RotateCcw className="size-4" />
            </button>
          )}
        </div>

        {/* Download / Warmup Progress Bar */}
        {status === 'loading' && (
          <div className="space-y-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" />
                {progressLabel}
              </span>
              <span className="tabular-nums">{progressPercent}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-500/20">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-200"
                style={{ width: `${Math.max(4, progressPercent)}%` }}
              />
            </div>
          </div>
        )}

        {/* Live Microphone Level & Tracker State */}
        {status === 'listening' && (
          <div className="flex items-center gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2">
            <span className="relative flex size-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full size-2.5 bg-emerald-500" />
            </span>
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 truncate">
              {trackerState ? formatTrackerState(trackerState, language) : formatTrackerState('acquiring', language)}
            </span>
            <div className="ms-auto flex items-center gap-2 w-24 shrink-0">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-emerald-950/15 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-75"
                  style={{ width: `${meterPercent}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
          >
            {typeof navigator !== 'undefined' && !navigator.onLine ? (
              <WifiOff className="size-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
            )}
            <span className="leading-snug">{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Live Word-by-Word Quran Mushaf Canvas */}
      <div className="rounded-2xl border border-border/60 bg-card/85 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold font-arabic-title text-foreground">سورة {currentSurahMeta.name}</span>
            {mode === 'memorization' && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground">
                {startAyah} – {endAyah}
              </span>
            )}
            {modelInfo && (
              <span className="hidden sm:inline rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                {modelInfo.tier ?? 'full'} • {modelInfo.backend.replace('onnxruntime-web/', '')}
              </span>
            )}
          </div>
          {blindMode && mode === 'memorization' && (
            <span className="text-[10px] text-muted-foreground">{L.peekHint}</span>
          )}
        </div>

        {mode === 'free' && !currentWord && status !== 'listening' ? (
          <p className="py-8 text-center text-xs text-muted-foreground leading-relaxed">{L.freeHint}</p>
        ) : loadingVerses ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : visibleVerses.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            {isEn
              ? 'Quran verse text unavailable offline. Open the Mushaf tab online once to cache all 604 pages.'
              : 'نص الآيات غير محفوظ محلياً بعد. افتح تبويب المصحف أثناء الاتصال مرة واحدة لحفظ جميع الصفحات.'}
          </p>
        ) : (
          <div
            dir="rtl" data-rtl-authored
            className="font-arabic-quran text-2xl sm:text-[26px] leading-[2.45] text-right select-none text-foreground"
          >
            {visibleVerses.map((ayah) => {
              const tokens = splitAyahWords(ayah.textUthmani);
              return (
                <span key={`${ayah.surahNumber}:${ayah.numberInSurah}`} className="inline">
                  {tokens.map((tok) => {
                    const ref: WordRef = {
                      surah: ayah.surahNumber,
                      ayah: ayah.numberInSurah,
                      word: tok.index,
                    };
                    const key = `${ref.surah}:${ref.ayah}:${ref.word}`;
                    const mistake = mistakeByWordKey.get(key);
                    const isActive = isSameWord(ref, currentWord);
                    const isRecited =
                      furthestWord !== null &&
                      furthestWord.surah === ref.surah &&
                      isWordBeforeOrEqual(ref, furthestWord);
                    const isHidden =
                      blindMode && mode === 'memorization' && !isRecited && !isActive && !mistake && !peekedWords.has(key);

                    let wordStyle = 'text-foreground';
                    if (mistake?.state === 'confirmed') {
                      wordStyle =
                        'bg-rose-500/20 text-rose-700 dark:text-rose-300 underline decoration-rose-500 decoration-wavy underline-offset-4';
                    } else if (mistake?.state === 'suspected') {
                      wordStyle = 'bg-amber-500/20 text-amber-800 dark:text-amber-300';
                    } else if (mistake?.state === 'resolved') {
                      wordStyle = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 underline decoration-dotted';
                    } else if (isActive) {
                      wordStyle =
                        'bg-emerald-500 text-white shadow-sm ring-2 ring-emerald-400/50';
                    } else if (isRecited) {
                      wordStyle = 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300';
                    }

                    return (
                      <span
                        key={key}
                        onClick={() => {
                          if (!isHidden) return;
                          setPeekedWords((prev) => {
                            const next = new Set(prev);
                            next.add(key);
                            return next;
                          });
                        }}
                        className={`inline-block rounded-lg px-1 mx-0.5 transition-all duration-150 ${wordStyle} ${
                          isHidden ? 'blur-[6px] opacity-35 hover:opacity-60 cursor-pointer' : ''
                        }`}
                      >
                        {tok.text}
                      </span>
                    );
                  })}
                  <span className="inline-flex items-center justify-center mx-1.5 text-sm font-cairo font-bold text-emerald-600 dark:text-emerald-400">
                    ﴿{ayah.numberInSurah}﴾
                  </span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Mistakes & Session Actions */}
      <div className="rounded-2xl border border-border/60 bg-card/85 p-3.5 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
            {confirmedMistakes.length === 0 ? (
              <CheckCircle2 className="size-4 text-emerald-500" />
            ) : (
              <AlertTriangle className="size-4 text-rose-500" />
            )}
            <span>{L.mistakesTitle}</span>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] tabular-nums text-muted-foreground">
              {confirmedMistakes.length}
            </span>
          </h3>

          {status === 'idle' && (currentWord || mistakes.length > 0) && (
            <div className="flex items-center gap-1.5">
              {onCreateHalqahNote && (
                <button
                  type="button"
                  data-compact-pill
                  disabled={noteSaved}
                  onClick={handleSaveNote}
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-600/15 px-3 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="size-3.5" />
                  <span>{noteSaved ? L.savedNote : L.saveNote}</span>
                </button>
              )}
              {onGradeVerse && mode === 'memorization' && (
                <button
                  type="button"
                  data-compact-pill
                  disabled={reviewGraded}
                  onClick={() => {
                    const confirmedCount = mistakes.filter((m) => m.state === 'confirmed').length;
                    onGradeVerse(confirmedCount === 0 ? 'easy' : confirmedCount <= 2 ? 'good' : 'hard');
                    setReviewGraded(true);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-border/70 px-3 text-[11px] font-bold text-foreground disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="size-3.5 text-emerald-500" />
                  <span>{reviewGraded ? L.graded : L.gradeGood}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {mistakes.length === 0 ? (
          <p className="text-xs text-muted-foreground py-1">{L.noMistakes}</p>
        ) : (
          <ul className="space-y-1.5">
            {mistakes.map((m) => {
              const wordText = findWordText(m.location);
              const badgeColor =
                m.state === 'confirmed'
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/25'
                  : m.state === 'resolved'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/25';
              const stateText =
                m.state === 'confirmed'
                  ? L.confirmed
                  : m.state === 'resolved'
                    ? L.selfCorrected
                    : L.suspected;

              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border/60 bg-background/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="shrink-0 rounded-lg bg-muted px-2 py-0.5 text-[11px] font-bold tabular-nums text-muted-foreground">
                      {L.ayahLabel} {m.location.ayah}
                    </span>
                    {wordText && (
                      <span className="font-arabic-quran text-lg leading-none text-foreground truncate">
                        {wordText}
                      </span>
                    )}
                    <span className="text-[11px] font-semibold text-muted-foreground truncate">
                      {formatTilawaErrorClass(m.errorClass, language)}
                    </span>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeColor}`}>
                    {stateText}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
