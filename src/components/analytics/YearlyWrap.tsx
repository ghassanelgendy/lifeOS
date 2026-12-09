import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion, type PanInfo } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Dumbbell,
  Flame,
  LayoutGrid,
  Moon,
  Play,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AnimatedCounter } from './AnimatedCounter';
import { getAvailableWrapYears, useYearlyWrap, type YearlyWrapData } from '../../hooks/useYearlyWrap';
import { buildYearlyWrapSummaryText, downloadYearlyWrapPng, shareYearlyWrap } from '../../lib/yearlyWrapCard';
import { useUIStore } from '../../stores/useUIStore';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TOTAL_SLIDES = 7;

type ViewMode = 'story' | 'overview';

function MiniMonthlyBars({ counts, color }: { counts: number[]; color: string }) {
  const max = Math.max(1, ...counts);
  return (
    <div dir="ltr" className="mt-4 flex h-24 items-end gap-1.5">
      {counts.map((c, idx) => {
        const pct = Math.max(c > 0 ? 8 : 3, Math.round((c / max) * 100));
        return (
          <div key={MONTHS_SHORT[idx]} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-20 w-full items-end">
              <div
                className={cn('w-full rounded-t-sm transition-all', color)}
                style={{ height: `${pct}%`, opacity: c > 0 ? 0.95 : 0.25 }}
                title={`${MONTHS_SHORT[idx]}: ${c}`}
              />
            </div>
            <span className="text-[10px] text-white/60">{MONTHS_SHORT[idx][0]}</span>
          </div>
        );
      })}
    </div>
  );
}

function volumeComparison(kg: number): string {
  if (kg <= 0) return 'Start logging sets to measure your lift volume';
  if (kg < 5000) return `Like lifting ${Math.max(1, Math.round(kg / 50))} olympic barbells`;
  if (kg < 30000) return `Equivalent to ${Math.max(1, Math.round(kg / 1500))} compact cars`;
  return `Equivalent to ${(kg / 6000).toFixed(1)} African elephants`;
}

export function YearlyWrap({
  year,
  onYearChange,
  onClose,
}: {
  year: number;
  onYearChange?: (nextYear: number) => void;
  onClose?: () => void;
}) {
  const { data, isLoading, isError, refetch } = useYearlyWrap(year);
  const privacy = useUIStore((s) => s.privacyMode);
  const language = useUIStore((s) => s.language);
  const isRtl = language === 'ar' || language === 'ar-EG';
  const reduceMotion = useReducedMotion();

  const [mode, setMode] = useState<ViewMode>('story');
  const [slide, setSlide] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const years = getAvailableWrapYears();
  const veil = privacy ? 'select-none blur-sm' : undefined;

  const goNext = useCallback(() => {
    setSlide((s) => (s < TOTAL_SLIDES - 1 ? s + 1 : s));
  }, []);

  const goPrev = useCallback(() => {
    setSlide((s) => (s > 0 ? s - 1 : s));
  }, []);

  useEffect(() => {
    setSlide(0);
  }, [year]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
        return;
      }
      if (mode !== 'story') return;
      if (e.key === 'ArrowRight') {
        if (isRtl) goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        if (isRtl) goNext();
        else goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, isRtl, goNext, goPrev, onClose]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) < 48) return;
    const forward = isRtl ? info.offset.x > 0 : info.offset.x < 0;
    if (forward) goNext();
    else goPrev();
  };

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 3000);
  };

  const handleShare = async (wrap: YearlyWrapData) => {
    try {
      const outcome = await shareYearlyWrap(wrap);
      if (outcome === 'copied') showFeedback('Summary copied & poster downloaded');
      else if (outcome === 'downloaded') showFeedback('Poster downloaded');
      else showFeedback('Shared!');
    } catch {
      showFeedback('Could not share');
    }
  };

  const handleDownload = async (wrap: YearlyWrapData) => {
    const ok = await downloadYearlyWrapPng(wrap);
    showFeedback(ok ? 'Poster saved as PNG' : 'Could not render poster');
  };

  const handleCopy = async (wrap: YearlyWrapData) => {
    try {
      await navigator.clipboard.writeText(buildYearlyWrapSummaryText(wrap));
      showFeedback('Summary copied');
    } catch {
      showFeedback('Could not copy');
    }
  };

  const slideTheme = [
    'from-slate-950 via-blue-950 to-slate-900',
    'from-slate-950 via-indigo-950 to-slate-900',
    'from-slate-950 via-amber-950/90 to-slate-900',
    'from-slate-950 via-emerald-950 to-slate-900',
    'from-slate-950 via-rose-950/90 to-slate-900',
    'from-slate-950 via-violet-950 to-slate-900',
    'from-slate-950 via-zinc-900 to-slate-950',
  ][slide];

  return (
    <div
      data-testid="yearly-wrap"
      className={cn(
        'min-h-screen w-full text-white bg-gradient-to-br transition-colors duration-500',
        mode === 'story' ? slideTheme : 'from-slate-950 via-slate-900 to-zinc-950',
      )}
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="mx-auto flex w-full max-w-4xl flex-col px-4 py-3">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-sky-400" />
            <span className="text-sm font-bold tracking-wide">lifeOS {year} Wrap</span>
          </div>

          <div className="flex items-center gap-2">
            {onYearChange && (
              <select
                aria-label="Select wrap year"
                value={year}
                onChange={(e) => onYearChange(Number(e.target.value))}
                className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white"
              >
                {years.map((y) => (
                  <option key={y} value={y} className="bg-slate-900 text-white">
                    {y}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setMode((m) => (m === 'story' ? 'overview' : 'story'))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20"
            >
              {mode === 'story' ? <LayoutGrid size={14} /> : <Play size={14} />}
              {mode === 'story' ? 'Overview' : 'Story Mode'}
            </button>

            {onClose && (
              <button
                type="button"
                aria-label="Close Yearly Wrap"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/10 hover:bg-white/20"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {feedback && (
          <div role="status" className="mt-3 rounded-lg border border-emerald-400/30 bg-emerald-500/20 px-3 py-1.5 text-center text-xs font-medium text-emerald-200">
            {feedback}
          </div>
        )}

        {isLoading && (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            <p className="text-sm text-white/75">Building your {year} story...</p>
          </div>
        )}

        {isError && !data && (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm text-rose-300">Could not load your Yearly Wrap data.</p>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        )}

        {data && mode === 'story' && (
          <div className="mt-4 flex flex-col">
            {/* Story Progress Bars */}
            <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="Yearly Wrap slides">
              {Array.from({ length: TOTAL_SLIDES }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={slide === i}
                  aria-label={`Slide ${i + 1} of ${TOTAL_SLIDES}`}
                  onClick={() => setSlide(i)}
                  className="h-1.5 overflow-hidden rounded-full bg-white/20"
                >
                  <span
                    className={cn(
                      'block h-full rounded-full transition-all',
                      i <= slide ? 'w-full bg-white' : 'w-0 bg-white',
                    )}
                  />
                </button>
              ))}
            </div>

            {/* Interactive Story Card */}
            <motion.div
              key={`${year}-${slide}`}
              drag={reduceMotion ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={handleDragEnd}
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.25 }}
              className="mt-4 flex min-h-[66vh] flex-col justify-between rounded-3xl border border-white/15 bg-white/5 p-6 sm:p-8 backdrop-blur-md"
            >
              {slide === 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-sky-300">
                    Your {data.year} in Review
                  </p>
                  <h1 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight">
                    A year of steady momentum
                  </h1>
                  <div className={cn('mt-8 grid grid-cols-2 gap-4', veil)}>
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-xs text-white/70">Active days</p>
                      <p className="mt-1 text-3xl font-extrabold tabular-nums">
                        <AnimatedCounter value={data.overview.active_days} />
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-xs text-white/70">Longest active streak</p>
                      <p className="mt-1 text-3xl font-extrabold tabular-nums">
                        <AnimatedCounter value={data.overview.longest_active_streak} suffix="d" />
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-xs text-white/70">Most active month</p>
                      <p className="mt-1 text-xl font-bold">
                        {data.overview.most_active_month ? MONTHS_SHORT[data.overview.most_active_month - 1] : '—'}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/10 p-4">
                      <p className="text-xs text-white/70">Busiest weekday</p>
                      <p className="mt-1 text-xl font-bold">
                        {data.overview.busiest_weekday != null ? WEEKDAYS[data.overview.busiest_weekday] : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {slide === 1 && (
                <div>
                  <div className="flex items-center gap-2 text-sky-300">
                    <CheckCircle2 size={18} />
                    <span className="text-xs font-bold uppercase tracking-widest">Tasks</span>
                  </div>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold">
                    <span className={veil}>
                      <AnimatedCounter value={data.tasks.completed_total} /> tasks checked off
                    </span>
                  </h2>
                  <p className="mt-2 text-sm text-white/75">
                    {data.tasks.completed_total > 0
                      ? `${data.tasks.adherence_pct}% on-time adherence · ${Math.round(data.tasks.focus_minutes / 60)}h focused`
                      : 'Complete tasks to unlock your yearly productivity breakdown.'}
                  </p>
                  <div className={cn('mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3', veil)}>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Focus hours</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{Math.round(data.tasks.focus_minutes / 60)}h</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Urgent done</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.tasks.urgent_completed}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3 col-span-2 sm:col-span-1">
                      <p className="text-xs text-white/70">Best day</p>
                      <p className="mt-1 text-lg font-bold tabular-nums">
                        {data.tasks.best_day ? `${data.tasks.best_day.count} (${data.tasks.best_day.date})` : '—'}
                      </p>
                    </div>
                  </div>
                  {data.tasks.top_lists.length > 0 && (
                    <div className={cn('mt-4 flex flex-wrap gap-2', veil)}>
                      {data.tasks.top_lists.map((l) => (
                        <span key={l.name} className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium">
                          {l.name}: {l.count}
                        </span>
                      ))}
                    </div>
                  )}
                  <MiniMonthlyBars counts={data.tasks.monthly_counts} color="bg-sky-400" />
                </div>
              )}

              {slide === 2 && (
                <div>
                  <div className="flex items-center gap-2 text-amber-300">
                    <Flame size={18} />
                    <span className="text-xs font-bold uppercase tracking-widest">Habits</span>
                  </div>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold">
                    <span className={veil}>
                      <AnimatedCounter value={data.habits.total_checkins} /> habit check-ins
                    </span>
                  </h2>
                  <p className="mt-2 text-sm text-white/75">
                    {data.habits.best_habit
                      ? `Top habit: ${data.habits.best_habit.title} (${data.habits.best_habit.completions}×)`
                      : 'Keep checking in on your habits to build your yearly highlights.'}
                  </p>
                  <div className={cn('mt-6 grid grid-cols-3 gap-3', veil)}>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Avg adherence</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.habits.avg_adherence_pct}%</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Perfect days</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.habits.perfect_days}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Best streak</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.habits.longest_streak.days}d</p>
                    </div>
                  </div>
                  {data.habits.top_habits.length > 0 && (
                    <ul className={cn('mt-4 space-y-1.5 text-xs text-white/85', veil)}>
                      {data.habits.top_habits.slice(0, 3).map((hb, idx) => (
                        <li key={hb.title} className="flex justify-between rounded-lg bg-white/10 px-3 py-1.5">
                          <span>{`${idx + 1}. ${hb.title}`}</span>
                          <span className="font-bold tabular-nums">{hb.completions}×</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <MiniMonthlyBars counts={data.habits.monthly_checkins} color="bg-amber-400" />
                </div>
              )}

              {slide === 3 && (
                <div>
                  <div className="flex items-center gap-2 text-emerald-300">
                    <Moon size={18} />
                    <span className="text-xs font-bold uppercase tracking-widest">Prayers &amp; Dhikr</span>
                  </div>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold">
                    <span className={veil}>
                      <AnimatedCounter value={data.prayers.total_prayed} /> prayers offered
                    </span>
                  </h2>
                  <p className="mt-2 text-sm text-white/75">
                    {`${data.prayers.on_time_pct}% on time · ${data.prayers.perfect_days} 5/5 days · Fajr streak ${data.prayers.longest_fajr_streak}d`}
                  </p>
                  <div className={cn('mt-5 grid grid-cols-5 gap-2', veil)}>
                    {(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).map((pName) => (
                      <div key={pName} className="rounded-xl bg-white/10 p-2.5 text-center">
                        <p className="text-[11px] font-medium text-white/70">{pName}</p>
                        <p className="mt-1 text-lg font-bold tabular-nums">{data.prayers.by_prayer[pName].prayed}</p>
                      </div>
                    ))}
                  </div>
                  <div className={cn('mt-3 grid grid-cols-2 gap-3', veil)}>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Qadaa made up</p>
                      <p className="mt-1 text-xl font-bold tabular-nums">{data.prayers.qadaa_made_up}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Azkar days</p>
                      <p className="mt-1 text-xl font-bold tabular-nums">{data.prayers.azkar_days}</p>
                    </div>
                  </div>
                  <MiniMonthlyBars counts={data.prayers.monthly_prayed} color="bg-emerald-400" />
                </div>
              )}

              {slide === 4 && (
                <div>
                  <div className="flex items-center gap-2 text-rose-300">
                    <Dumbbell size={18} />
                    <span className="text-xs font-bold uppercase tracking-widest">Workouts</span>
                  </div>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold">
                    <span className={veil}>
                      <AnimatedCounter value={data.workouts.total_volume_kg} suffix=" kg" /> lifted
                    </span>
                  </h2>
                  <p className="mt-2 text-sm text-white/75">{volumeComparison(data.workouts.total_volume_kg)}</p>
                  <div className={cn('mt-6 grid grid-cols-3 gap-3', veil)}>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Workout days</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.workouts.workout_days}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Total sets</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.workouts.total_sets}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Week streak</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.workouts.longest_weekly_streak}w</p>
                    </div>
                  </div>
                  {data.workouts.heaviest_lift && (
                    <div className={cn('mt-4 rounded-xl bg-white/10 p-3 text-xs', veil)}>
                      <span className="text-white/70">Heaviest lift: </span>
                      <strong className="text-white">
                        {`${data.workouts.heaviest_lift.exercise_name} — ${data.workouts.heaviest_lift.weight_kg} kg × ${data.workouts.heaviest_lift.reps}`}
                      </strong>
                    </div>
                  )}
                  <MiniMonthlyBars counts={data.workouts.monthly_workouts} color="bg-rose-400" />
                </div>
              )}

              {slide === 5 && (
                <div>
                  <div className="flex items-center gap-2 text-violet-300">
                    <BookOpen size={18} />
                    <span className="text-xs font-bold uppercase tracking-widest">Quran</span>
                  </div>
                  <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold">
                    <span className={veil}>
                      <AnimatedCounter value={data.quran.wird_days} /> Quran wird days
                    </span>
                  </h2>
                  <p className="mt-2 text-sm text-white/75">
                    {`${data.quran.ayahs_memorized_in_year} ayahs memorized/reviewed · ${data.quran.surahs_touched} surahs touched`}
                  </p>
                  <div className={cn('mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3', veil)}>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Best streak</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.quran.longest_wird_streak}d</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Est. pages</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.quran.estimated_pages_read_in_year}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Khatmas</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">
                        {data.quran.reading_khatmas_completed + data.quran.memorization_khatmas_completed}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <p className="text-xs text-white/70">Reading time</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{data.quran.total_reading_minutes}m</p>
                    </div>
                  </div>
                  <MiniMonthlyBars counts={data.quran.monthly_wird_days} color="bg-violet-400" />
                </div>
              )}

              {slide === 6 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-sky-300">
                    {data.year} Summary Card
                  </p>
                  <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold">Your year at a glance</h2>
                  <div className={cn('mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm', veil)}>
                    <div className="rounded-xl bg-white/10 p-3.5">
                      <p className="text-xs font-bold text-sky-300">TASKS</p>
                      <p className="mt-1 font-semibold">{data.tasks.completed_total} completed ({data.tasks.adherence_pct}%)</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3.5">
                      <p className="text-xs font-bold text-amber-300">HABITS</p>
                      <p className="mt-1 font-semibold">{data.habits.total_checkins} check-ins ({data.habits.avg_adherence_pct}%)</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3.5">
                      <p className="text-xs font-bold text-emerald-300">PRAYERS</p>
                      <p className="mt-1 font-semibold">{data.prayers.total_prayed} prayed ({data.prayers.perfect_days} 5/5 days)</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3.5">
                      <p className="text-xs font-bold text-rose-300">WORKOUTS</p>
                      <p className="mt-1 font-semibold">{data.workouts.workout_days} days · {data.workouts.total_volume_kg.toLocaleString()} kg</p>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3.5 sm:col-span-2">
                      <p className="text-xs font-bold text-violet-300">QURAN</p>
                      <p className="mt-1 font-semibold">{data.quran.wird_days} wird days · {data.quran.ayahs_memorized_in_year} ayahs · {data.quran.surahs_touched} surahs</p>
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button type="button" onClick={() => void handleShare(data)} className="gap-1.5">
                      <Share2 size={15} />
                      Share
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => void handleDownload(data)} className="gap-1.5">
                      <Download size={15} />
                      Download Poster
                    </Button>
                    <Button type="button" variant="outline" onClick={() => void handleCopy(data)} className="gap-1.5">
                      <Copy size={15} />
                      Copy Summary
                    </Button>
                  </div>
                </div>
              )}

              {/* Bottom Slide Controls */}
              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
                <button
                  type="button"
                  disabled={slide === 0}
                  onClick={goPrev}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold disabled:opacity-35 hover:bg-white/20"
                >
                  <ChevronLeft size={14} className={isRtl ? 'rotate-180' : undefined} />
                  Previous
                </button>
                <span className="text-xs text-white/60 tabular-nums">{`${slide + 1} / ${TOTAL_SLIDES}`}</span>
                <button
                  type="button"
                  disabled={slide === TOTAL_SLIDES - 1}
                  onClick={goNext}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold disabled:opacity-35 hover:bg-white/25"
                >
                  Next
                  <ChevronRight size={14} className={isRtl ? 'rotate-180' : undefined} />
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {data && mode === 'overview' && (
          <div className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 p-5">
              <div>
                <h1 className="text-2xl font-extrabold">{data.year} Yearly Summary</h1>
                <p className={cn('text-xs text-white/75', veil)}>
                  {`${data.overview.active_days} active days · ${data.overview.longest_active_streak}d longest streak · ${data.overview.total_points_earned.toLocaleString()} pts earned`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => void handleShare(data)} className="gap-1.5">
                  <Share2 size={14} />
                  Share
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => void handleDownload(data)} className="gap-1.5">
                  <Download size={14} />
                  Download Poster
                </Button>
              </div>
            </div>

            <div className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3', veil)}>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-bold text-sky-300">TASKS</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{data.tasks.completed_total}</p>
                <p className="text-xs text-white/70">{`${data.tasks.adherence_pct}% adherence · ${Math.round(data.tasks.focus_minutes / 60)}h focus`}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-bold text-amber-300">HABITS</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{data.habits.total_checkins}</p>
                <p className="text-xs text-white/70">{`${data.habits.avg_adherence_pct}% avg · ${data.habits.perfect_days} perfect days`}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-bold text-emerald-300">PRAYERS</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{data.prayers.total_prayed}</p>
                <p className="text-xs text-white/70">{`${data.prayers.on_time_pct}% on time · ${data.prayers.perfect_days} 5/5 days`}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <p className="text-xs font-bold text-rose-300">WORKOUTS</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{data.workouts.workout_days} days</p>
                <p className="text-xs text-white/70">{`${data.workouts.total_sets} sets · ${data.workouts.total_volume_kg.toLocaleString()} kg`}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/5 p-4 sm:col-span-2">
                <p className="text-xs font-bold text-violet-300">QURAN</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{data.quran.wird_days} wird days</p>
                <p className="text-xs text-white/70">
                  {`${data.quran.ayahs_memorized_in_year} ayahs memorized/reviewed · ${data.quran.surahs_touched} surahs · ${data.quran.longest_wird_streak}d streak`}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <h2 className="mb-3 text-sm font-bold">Monthly Activity Across Domains</h2>
              <div dir="ltr" className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={MONTHS_SHORT.map((label, i) => ({
                      label,
                      tasks: data.tasks.monthly_counts[i] ?? 0,
                      habits: data.habits.monthly_checkins[i] ?? 0,
                      prayers: data.prayers.monthly_prayed[i] ?? 0,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" />
                    <XAxis dataKey="label" tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#cbd5e1', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(255,255,255,0.15)',
                        borderRadius: '8px',
                        color: '#f8fafc',
                      }}
                    />
                    <Bar dataKey="tasks" fill="#38bdf8" name="Tasks" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="habits" fill="#fbbf24" name="Habits" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="prayers" fill="#34d399" name="Prayers" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
