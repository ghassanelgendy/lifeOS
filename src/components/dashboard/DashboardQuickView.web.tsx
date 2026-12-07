import { useToday } from '../../hooks/useResumeRevision';
import { useMemo, useState, useCallback, useEffect, useRef, useLayoutEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { createPortal } from 'react-dom';
import { AnimatedNumber, GrowBar, useRise } from './dashboardMotion';
import { Link, useNavigate } from 'react-router-dom';
import { format, isToday, parseISO, subDays } from 'date-fns';
import { Sparkles, ArrowRight, Coins, CheckCircle2, Check, ChevronDown, ChevronRight, MoreVertical, X, Trash2, Copy, BookOpen } from 'lucide-react';
import { getSpecificSurahHabitTarget } from '../../../lib/quran-memorizer';
import { getAzkarHabitCategory } from '../../hooks/useAzkar';
import { cn } from '../ui/cn';
import { useCompletedTasks, useOverdueTasks, useTodayTasks, useToggleTask, useCreateTask } from '../../hooks/useTasks';
import { useUpdateTask, useDeleteTask } from '../../hooks/useTasks.web';
import { useWeeklyAdherence, useLogHabit, useHabitInsights } from '../../hooks/useHabits.web';
import { useTodayScreentime } from '../../hooks/useScreentime';
import { useLastNightSleepMinutes, useSleepMinutesForDay, useSleepMetrics, useSleepStages } from '../../hooks/useSleep';
import { usePointsBalance, getPointsConfig, useRescueTask } from '../../hooks/usePoints';
import { useDashboardUpcomingItems, habitMatchesDay, isHabitShownInQuickView } from '../../hooks/useDashboardUpcomingItems';
import { useUIStore } from '../../stores/useUIStore';
import { usePrayerTracker } from '../../hooks/usePrayerHabits.web';
import { usePrayerTimes } from '../../hooks/usePrayerTimes';
import { isPrayerStatusComplete } from '../../lib/prayerStatus';
import { useAuth } from '../../hooks/useAuth';
import { useHaptics } from '../../hooks/useHaptics';
import { useToggleCalendarEvent } from '../../hooks/useCalendar';
import { supabase } from '../../lib/supabase';
import type { Task } from '../../types/schema';
import { HadithWidget } from './HadithWidget';
import { AzkarDashboardWidget } from './AzkarDashboardWidget';
import { GettingStartedChecklist } from './GettingStartedChecklist';
import { MarqueeTitle } from '../ui/MarqueeTitle';
import { useBackLayer } from '../../lib/backStack';


function formatDurationMinutes(minutes: number) {
  const total = Math.round(Math.max(0, minutes));
  if (total <= 0) return '0m';
  const h = Math.floor(total / 60);
  const min = total % 60;
  if (h <= 0) return `${min}m`;
  if (min === 0) return `${h}h`;
  return `${h}h ${min}m`;
}

function timeStringToMinutes(value?: string | null): number | null {
  if (!value) return null;
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return Math.max(0, Math.min(24 * 60, h * 60 + m));
}

function isoToDayMinutes(value?: string | null): number | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.getHours() * 60 + d.getMinutes();
}

/** Inline nav pills (Due today header, What’s next, metric cards, sleep). */
const QV_LINK_PILL =
  'ds-t inline-flex items-center gap-1 rounded-control border border-separator px-2.5 py-1 text-caption font-medium text-ink-2 hover:text-ink hover:bg-hover';
const QV_LINK_ARROW = 'size-3 shrink-0';

type TimeSegment = { start: number; end: number }; // 0 to 1440

function mergeSegments(segs: TimeSegment[], mergeGap = 5): TimeSegment[] {
  if (!segs.length) return [];
  const sorted = [...segs].sort((a, b) => a.start - b.start);
  const merged: TimeSegment[] = [];
  let current = { ...sorted[0] };
  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i];
    if (next.start <= current.end + mergeGap) {
      current.end = Math.max(current.end, next.end);
    } else {
      merged.push(current);
      current = { ...next };
    }
  }
  merged.push(current);
  return merged;
}

function intersectSegments(a: TimeSegment[], b: TimeSegment[]): TimeSegment[] {
  const result: TimeSegment[] = [];
  for (const s1 of a) {
    for (const s2 of b) {
      const maxStart = Math.max(s1.start, s2.start);
      const minEnd = Math.min(s1.end, s2.end);
      if (maxStart < minEnd) {
        result.push({ start: maxStart, end: minEnd });
      }
    }
  }
  return mergeSegments(result, 0);
}

function subtractSegments(target: TimeSegment[], subtract: TimeSegment[]): TimeSegment[] {
  let current = [...target];
  for (const sub of subtract) {
    const next: TimeSegment[] = [];
    for (const seg of current) {
      if (sub.end <= seg.start || sub.start >= seg.end) {
        next.push(seg);
      } else {
        if (seg.start < sub.start) next.push({ start: seg.start, end: sub.start });
        if (seg.end > sub.end) next.push({ start: sub.end, end: seg.end });
      }
    }
    current = next;
  }
  return current;
}

function parseDueForSort(t: Task): number {
  if (!t.due_date) return 0;
  const tp = t.due_time && t.due_time.length >= 5 ? t.due_time.slice(0, 5) : '00:00';
  const d = t.due_date.includes('T') ? t.due_date.split('T')[0] : t.due_date;
  return new Date(`${d}T${tp}`).getTime();
}

type DueKind = 'prayer' | 'task' | 'habit' | 'event';

const ACCENT_DOT: Record<DueKind, string> = {
  prayer: 'bg-slate-500/70',
  task: 'bg-amber-500/70',
  habit: 'bg-emerald-500/70',
  event: 'bg-sky-500/70',
};function DueTodayRow({
  kind,
  title,
  subtitle,
  done,
  busy,
  onToggle,
  label,
  showToggle,
  color,
  onClick,
  onRescue,
  balance = 0,
  rescueCost = 100,
  subtasks = [],
  onToggleSubtask,
  onContextMenu,
}: {
  kind: DueKind;
  title: string;
  subtitle?: string;
  done: boolean;
  busy?: boolean;
  onToggle?: () => void;
  label: string;
  showToggle: boolean;
  color?: string;
  onClick?: () => void;
  onRescue?: () => void;
  balance?: number;
  rescueCost?: number;
  subtasks?: Array<{ id: string; title?: string; is_completed: boolean }>;
  onToggleSubtask?: (id: string) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
}) {
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const kindLabel =
    kind === 'prayer' ? 'Prayer' : kind === 'task' ? 'Task' : kind === 'habit' ? 'Habit' : 'Event';

  const hasSubtasks = subtasks && subtasks.length > 0;
  const completedCount = subtasks ? subtasks.filter((s) => s.is_completed).length : 0;
  const totalCount = subtasks ? subtasks.length : 0;
  const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const azkarCategory = kind === 'habit' ? getAzkarHabitCategory(title, subtitle) : null;
  const quranTarget = kind === 'habit' && !azkarCategory ? getSpecificSurahHabitTarget(title, subtitle) : null;

  return (
    <div
      className={cn(
        'task-item group flex flex-col rounded-xl border p-3 sm:p-3.5',
        'transition-colors duration-200',
        done
          ? kind === 'prayer'
            ? 'border-slate-500/15 bg-slate-500/[0.04]'
            : 'border-primary/15 bg-primary/[0.04]'
          : 'border-transparent bg-sunken hover:bg-hover',
      )}
      onContextMenu={onContextMenu}
      data-haptic-longpress={onContextMenu ? '' : undefined}
    >
      <div 
        className={cn("flex items-stretch gap-3 w-full", onClick && 'cursor-pointer')}
        onClick={onClick}
      >
        {showToggle && onToggle ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={label}
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            className={cn(
              'relative mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
              hasSubtasks && !done
                ? 'border-0 bg-background/80'
                : cn(
                    'border-2',
                    done
                      ? kind === 'prayer'
                        ? 'border-slate-500 bg-slate-500 text-slate-50'
                        : 'border-primary bg-primary text-primary-foreground'
                      : kind === 'prayer'
                        ? 'border-muted-foreground/25 bg-background/80 hover:border-slate-500/50 hover:bg-accent/40 active:scale-95'
                        : 'border-muted-foreground/25 bg-background/80 hover:border-primary/50 hover:bg-accent/40 active:scale-95'
                  ),
              busy && 'pointer-events-none opacity-50',
            )}
          >
            <div className="relative flex h-full w-full items-center justify-center">
              {hasSubtasks && !done ? (
                <>
                  <svg className="absolute inset-0 size-full -rotate-90" viewBox="0 0 44 44">
                    <circle
                      cx="22"
                      cy="22"
                      r="21"
                      fill="none"
                      className="stroke-muted-foreground/25"
                      strokeWidth="2"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="21"
                      fill="none"
                      className="transition-[stroke-dashoffset] duration-300"
                      style={{
                        strokeDasharray: '131.95',
                        strokeDashoffset: `${131.95 - (131.95 * percentage) / 100}`,
                        stroke: 'var(--primary)',
                        
                      }}
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span
                    className={cn(
                      'absolute size-2.5 rounded-full transition-opacity duration-200 opacity-100',
                      !color && ACCENT_DOT[kind]
                    )}
                    style={color ? { backgroundColor: color } : undefined}
                    aria-hidden
                  />
                </>
              ) : (
                <>
                  <span
                    className={cn(
                      'absolute size-2.5 rounded-full transition-[transform,opacity] duration-200',
                      !color && ACCENT_DOT[kind],
                      done ? 'scale-95 opacity-0' : 'scale-100 opacity-100'
                    )}
                    style={color ? { backgroundColor: color } : undefined}
                    aria-hidden
                  />
                  <svg
                    className={cn(
                      "task-checkmark absolute transition-opacity duration-300",
                      done ? "task-checkmark--active opacity-100" : "opacity-0"
                    )}
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path className="task-checkmark__check" d="M4 8.5 7 11 12 5" />
                  </svg>
                </>
              )}
            </div>
          </button>
        ) : (
          <div
            className={cn(
              'mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/20 bg-muted/30',
            )}
            aria-hidden
          >
            <div className="size-4 text-ink-3" />
          </div>
        )}

        <div className="min-w-0 flex-1 pt-0.5 flex justify-between items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 gap-y-1">
              <span className="inline-flex items-center gap-1.5 text-caption font-medium text-ink-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-1.5 rounded-pill',
                    !color && kind === 'prayer' && 'bg-slate-500',
                    !color && kind === 'task' && 'bg-amber-500',
                    !color && kind === 'habit' && 'bg-emerald-500',
                    !color && kind === 'event' && 'bg-sky-500',
                  )}
                  style={color ? { backgroundColor: color } : undefined}
                />
                {kindLabel}
              </span>
              {azkarCategory && (
                <button
                  type="button"
                  data-compact-pill
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/azkar');
                  }}
                  className="ds-t inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] leading-tight font-medium bg-sunken text-ink hover:bg-hover shrink-0 cursor-pointer"
                  title={`فتح ${azkarCategory} في قسم الأذكار`}
                >
                  <Sparkles size={10} />
                  <span>{azkarCategory}</span>
                </button>
              )}
              {quranTarget && (
                <button
                  type="button"
                  data-compact-pill
                  onClick={(e) => {
                    e.stopPropagation();
                    localStorage.setItem('quran_active_page_v1', quranTarget.page.toString());
                    localStorage.setItem('quran_last_position_v1', JSON.stringify({ activeTab: 'reader', selectedSurah: quranTarget.surahId }));
                    window.dispatchEvent(new CustomEvent('lifeos:openQuran', {
                      detail: {
                        page: quranTarget.page,
                        surah: quranTarget.surahId,
                        ayah: quranTarget.ayahNumber || 1,
                        mode: 'reading',
                        tab: 'reader',
                      }
                    }));
                    navigate(`/quran?page=${quranTarget.page}&surah=${quranTarget.surahId}&ayah=${quranTarget.ayahNumber || 1}&mode=reading&tab=reader`);
                  }}
                  className="ds-t inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] leading-tight font-medium bg-sunken text-ink hover:bg-hover shrink-0 cursor-pointer"
                  title={`فتح ${quranTarget.surahName} في المصحف`}
                >
                  <BookOpen size={10} />
                  <span>{quranTarget.label}</span>
                </button>
              )}
              {done && (
                <span className={cn("text-caption font-medium", kind === 'prayer' ? "text-slate-500 dark:text-slate-400" : "text-primary")}>Done</span>
              )}
              {hasSubtasks && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsExpanded(!isExpanded);
                  }}
                  className="ds-t text-caption px-2 py-1 rounded-control bg-sunken text-ink font-medium hover:bg-hover flex items-center gap-1 cursor-pointer"
                >
                  <span>{completedCount}/{totalCount} ({percentage}%)</span>
                  {isExpanded ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                </button>
              )}
            </div>
            <div className="mt-1">
              <MarqueeTitle
                title={title}
                className={cn(
                  'text-sm font-medium leading-snug',
                  done ? 'line-through decoration-muted-foreground/50 text-ink-2' : 'text-foreground'
                )}
              />
            </div>
            {subtitle ? <p className="mt-0.5 text-caption text-ink-3 tabular-nums font-medium">{subtitle}</p> : null}
          </div>

          <div className="flex items-center gap-1 shrink-0 ms-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void navigator.clipboard.writeText(title).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                });
              }}
              className={cn(
                "p-1 rounded transition-colors",
                copied
                  ? "text-green-500"
                  : "text-ink-3 opacity-0 group-hover:opacity-100 hover:text-muted-foreground"
              )}
              title="Copy title"
            >
              <Copy size={12} />
            </button>

            {onRescue && !done && (
              <button
                type="button"
                disabled={balance < rescueCost}
                onClick={(e) => {
                  e.stopPropagation();
                  onRescue();
                }}
                className={cn(
                  "ds-t inline-flex items-center gap-1 rounded-control border px-3 min-h-8 text-label font-medium shrink-0 self-center",
                  balance >= rescueCost
                    ? "border-separator text-ink hover:bg-hover"
                    : "bg-secondary border-border text-muted-foreground cursor-not-allowed opacity-60"
                )}
                title={balance >= rescueCost ? "Rescue this task to today" : `Need ${rescueCost} points to rescue`}
              >
                <Coins className="size-3.5" />
                Rescue
              </button>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isExpanded && hasSubtasks && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden w-full"
          >
            <div 
              className="mt-3 ps-14 pe-2 space-y-2 border-t border-border/30 pt-3"
              onClick={(e) => e.stopPropagation()}
            >
              {subtasks.map((subtask) => (
                <div key={subtask.id} className="flex items-center gap-2.5 py-1 text-sm text-foreground">
                  <button
                    type="button"
                    onClick={() => onToggleSubtask?.(subtask.id)}
                    className={cn(
                      "w-4.5 h-4.5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer",
                      subtask.is_completed
                        ? "bg-green-500 border-green-500 text-white"
                        : "border-muted-foreground/30 hover:border-foreground/50"
                    )}
                  >
                    {subtask.is_completed && <Check size={11} strokeWidth={3} />}
                  </button>
                  <span className={cn("text-xs font-medium", subtask.is_completed && "line-through text-ink-2")}>
                    {subtask.title || 'Untitled Subtask'}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

type ContextMenuState = {
  x: number;
  y: number;
  entry: any;
  kind: DueKind;
  isDone: boolean;
  isWontDo?: boolean;
} | null;

export function DashboardQuickView({ onSelectEntry }: { onSelectEntry: (entry: any) => void }) {
  const rise = useRise();
  const [parent] = useAutoAnimate();
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  useBackLayer(contextMenu !== null, () => setContextMenu(null));

  const togglingEventsRef = useRef<Record<string, boolean>>({});

  const handleTooltipClick = (id: string) => {
    setActiveTooltip(id);
    setTimeout(() => {
      setActiveTooltip((current) => (current === id ? null : current));
    }, 700);
  };

  // Keep context menu strictly within viewport boundaries when rendered in portal
  useLayoutEffect(() => {
    if (!contextMenu || !contextMenuRef.current) return;
    const el = contextMenuRef.current;
    const rect = el.getBoundingClientRect();
    const padding = 12;
    let adjustedX = contextMenu.x;
    let adjustedY = contextMenu.y;

    if (contextMenu.x + rect.width > window.innerWidth - padding) {
      adjustedX = Math.max(padding, window.innerWidth - rect.width - padding);
    }
    if (contextMenu.y + rect.height > window.innerHeight - padding) {
      adjustedY = Math.max(padding, window.innerHeight - rect.height - padding);
    }

    if (adjustedX !== contextMenu.x || adjustedY !== contextMenu.y) {
      el.style.left = `${adjustedX}px`;
      el.style.top = `${adjustedY}px`;
    }
  }, [contextMenu]);

  // Close context menu on outside click, Escape, or scroll
  useEffect(() => {
    if (!contextMenu) return;
    const handleClick = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const handleScroll = (e: Event) => {
      if (contextMenuRef.current && contextMenuRef.current.contains(e.target as Node)) {
        return;
      }
      setContextMenu(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleScroll);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleScroll);
    };
  }, [contextMenu]);

  const handleOpenContextMenu = useCallback((
    e: React.MouseEvent,
    entry: any,
    kind: DueKind,
    isDone: boolean,
    isWontDo = false
  ) => {
    e.preventDefault();
    e.stopPropagation();

    let clientX = e.clientX;
    let clientY = e.clientY;

    if (clientX === 0 && clientY === 0 && e.currentTarget) {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      clientX = rect.left + Math.min(40, rect.width / 2);
      clientY = rect.top + Math.min(24, rect.height / 2);
    }

    const padding = 12;
    const approxMenuWidth = 200;
    const approxMenuHeight = 220;

    const x = Math.max(padding, Math.min(clientX, window.innerWidth - approxMenuWidth - padding));
    const y = Math.max(padding, Math.min(clientY, window.innerHeight - approxMenuHeight - padding));

    setContextMenu({
      x,
      y,
      entry,
      kind,
      isDone,
      isWontDo,
    });
  }, []);


  // Moves on at midnight and when the app is reopened.
  const today = useToday();
  const todayStr = format(today, 'yyyy-MM-dd');
  const { data: overdueTasks = [] } = useOverdueTasks();
  const { data: todayTasks = [] } = useTodayTasks();
  const { data: completedTasks = [] } = useCompletedTasks();
  const { todayLogs, habits, dailyAdherence, adherence: weekAdherence } = useWeeklyAdherence();

  const todayScreentime = useTodayScreentime();
  const lastNightSleep = useLastNightSleepMinutes();
  const todaySleepMinutes = useSleepMinutesForDay(today);
  const { avgBedtimeMinutes } = useSleepMetrics(7);

  const { user } = useAuth();
  const pointsBalance = usePointsBalance();
  const rescueTask = useRescueTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const pointsConfig = getPointsConfig();

  const startOfDayStr = format(subDays(today, 1), 'yyyy-MM-dd') + 'T00:00:00.000Z';
  const endOfDayStr = format(today, 'yyyy-MM-dd') + 'T23:59:59.999Z';
  const { data: sleepSegments = [] } = useSleepStages(startOfDayStr, endOfDayStr);

  const timelineBlocks = useMemo(() => {
    const dayStart = new Date(today);
    dayStart.setHours(0, 0, 0, 0);
    const dayStartMs = dayStart.getTime();

    // 1. Process Sleep Segments
    const rawSleep: TimeSegment[] = [];
    for (const seg of sleepSegments) {
      if ((seg.stage || '').toLowerCase() === 'awake') continue;
      const st = new Date(seg.started_at).getTime();
      const ed = new Date(seg.ended_at).getTime();
      if (isNaN(st) || isNaN(ed) || st >= ed) continue;
      const overlapStart = Math.max(st, dayStartMs);
      const overlapEnd = Math.min(ed, dayStartMs + 86400000);
      if (overlapEnd > overlapStart) {
        rawSleep.push({
          start: (overlapStart - dayStartMs) / 60000,
          end: (overlapEnd - dayStartMs) / 60000,
        });
      }
    }

    // 2. Process Screentime by packing durations backwards from last_active_at
    const packStats = (stats: any[]) => {
      const validStats = stats.filter(s => s.last_active_at && s.total_time_seconds > 0);
      validStats.sort((a, b) => new Date(b.last_active_at).getTime() - new Date(a.last_active_at).getTime());
      
      const packed: TimeSegment[] = [];
      let nextAllowedEnd = dayStartMs + 86400000;

      for (const stat of validStats) {
        const targetEnd = new Date(stat.last_active_at).getTime();
        const durationMs = stat.total_time_seconds * 1000;
        
        let ed = Math.min(targetEnd, nextAllowedEnd);
        let st = ed - durationMs;
        
        // Prevent shifting before the start of the day if possible, though it just gets clipped anyway
        nextAllowedEnd = st;
        
        const overlapStart = Math.max(st, dayStartMs);
        const overlapEnd = Math.min(ed, dayStartMs + 86400000);
        
        if (overlapEnd > overlapStart) {
          packed.push({
            start: (overlapStart - dayStartMs) / 60000,
            end: (overlapEnd - dayStartMs) / 60000,
          });
        }
      }
      return packed;
    };

    const pcStats = [...(todayScreentime.rawAppStats || []), ...(todayScreentime.rawWebsiteStats || [])].filter(s => {
      const src = (s.source || '').toLowerCase();
      const pf = (s.platform || '').toLowerCase();
      return src === 'pc' || pf === 'windows' || pf === 'macos' || pf === 'linux';
    });

    const phoneStats = [...(todayScreentime.rawAppStats || []), ...(todayScreentime.rawWebsiteStats || [])].filter(s => {
      const src = (s.source || '').toLowerCase();
      const pf = (s.platform || '').toLowerCase();
      return src === 'mobile' || pf === 'ios' || pf === 'android' || src === 'phone';
    });

    const rawPC = packStats(pcStats);
    const rawPhone = packStats(phoneStats);

    const mergedSleep = mergeSegments(rawSleep, 0);
    const mergedPC = mergeSegments(rawPC, 5);
    const mergedPhone = mergeSegments(rawPhone, 5);

    const overlap = intersectSegments(mergedPC, mergedPhone);
    const purePC = subtractSegments(mergedPC, overlap);
    const purePhone = subtractSegments(mergedPhone, overlap);

    return {
      sleep: mergedSleep,
      pc: purePC,
      phone: purePhone,
      overlap,
    };
  }, [today, sleepSegments, todayScreentime.rawAppStats, todayScreentime.rawWebsiteStats]);
  const upcomingItems = useDashboardUpcomingItems({
    lookAheadDays: 7,
    includePrayer: false,
    excludeDetoxHabits: true,
  });
  const { privacyMode } = useUIStore();
  const toggleTask = useToggleTask();
  const createTask = useCreateTask();
  const logHabit = useLogHabit();
  const haptic = useHaptics();
  const toggleCalendarEvent = useToggleCalendarEvent();
  const { tracker: prayerTracker, togglePrayerStatus, isLoading: prayerLoading } = usePrayerTracker(today);
  const { times: prayerTimesList, nextPrayer: nextPrayerKey, nextPrayerTime } = usePrayerTimes();

  const quickViewHabits = useMemo(() => habits.filter(isHabitShownInQuickView), [habits]);
  const { data: habitInsights = {} } = useHabitInsights(quickViewHabits);
  // Derive a habitId -> average minutes map from insights (same data the Habits page uses)
  const habitAverages = useMemo(() => {
    const result: Record<string, number> = {};
    for (const [id, insight] of Object.entries(habitInsights)) {
      if (insight.eventCount > 0 && insight.usualTimeLabel !== 'No usual time yet') {
        const match = insight.usualTimeLabel.match(/Usually (\d+):(\d+)\s*(AM|PM)/i);
        if (match) {
          let hour = parseInt(match[1], 10);
          const min = parseInt(match[2], 10);
          const isPM = match[3].toUpperCase() === 'PM';
          if (isPM && hour !== 12) hour += 12;
          if (!isPM && hour === 12) hour = 0;
          result[id] = hour * 60 + min;
        }
      }
    }
    return result;
  }, [habitInsights]);

  const overdueIncomplete = useMemo(
    () => overdueTasks.filter((t) => !t.is_completed && !t.calendar_source_key && !t.calendar_event_id).sort((a, b) => parseDueForSort(a) - parseDueForSort(b)),
    [overdueTasks],
  );

  const tasksDueTodayOnly = useMemo(
    () => todayTasks.filter((t) => !t.is_completed && !t.calendar_source_key && !t.calendar_event_id).sort((a, b) => parseDueForSort(a) - parseDueForSort(b)),
    [todayTasks],
  );

  const habitsDueToday = useMemo(
    () => quickViewHabits.filter((h) => habitMatchesDay(h, today)),
    [quickViewHabits, today],
  );

  const isHabitDoneToday = useCallback(
    (habitId: string) => todayLogs.some((l) => l.habit_id === habitId && l.date === todayStr && l.completed),
    [todayLogs, todayStr]
  );

  const handleToggleCalendarItem = useCallback(async (item: any, isDone: boolean) => {
    if (togglingEventsRef.current[item.id]) return;
    togglingEventsRef.current[item.id] = true;
    setTimeout(() => {
      delete togglingEventsRef.current[item.id];
    }, 800);

    const nextCompleted = !isDone;
    const evId = item.originalId || item.id.replace('event-', '');
    const parsedStart = item.start_time ? parseISO(item.start_time) : new Date();

    // Toggle calendar event in database
    if (item.type !== 'ical') {
      void toggleCalendarEvent.mutate({ id: evId, isCompleted: nextCompleted });
    }

    // Also sync any linked task if exists
    const evKey = item.type === 'ical' ? `ical:${item.id.replace('event-', '')}` : `event:${item.id.replace('event-', '')}`;
    const evDate = format(parsedStart, 'yyyy-MM-dd');
    let currentLinked =
      completedTasks.find(t => (t.calendar_source_key === evKey || t.calendar_event_id === evId) && t.due_date === evDate) ||
      todayTasks.find(t => (t.calendar_source_key === evKey || t.calendar_event_id === evId) && t.due_date === evDate) ||
      overdueTasks.find(t => (t.calendar_source_key === evKey || t.calendar_event_id === evId) && t.due_date === evDate);

    if (!currentLinked && user?.id && item.type === 'ical') {
      const { data: existingTasks } = await supabase
        .from('tasks')
        .select('id, is_completed')
        .eq('user_id', user.id)
        .eq('calendar_source_key', evKey)
        .limit(1);
      if (existingTasks && existingTasks.length > 0) {
        currentLinked = existingTasks[0] as any;
      }
    }

    if (currentLinked) {
      await toggleTask.mutateAsync(currentLinked.id);
    } else if (item.type === 'ical') {
      await createTask.mutateAsync({
        title: item.title,
        is_completed: nextCompleted,
        priority: 'none',
        due_date: evDate,
        due_time: item.allDay ? undefined : format(parsedStart, 'HH:mm'),
        calendar_source_key: evKey,
        calendar_event_id: null,
        tag_ids: [],
        recurrence: 'none',
      });
    }
  }, [completedTasks, todayTasks, overdueTasks, user?.id, toggleCalendarEvent, toggleTask, createTask]);

  const completedTodayPrayers = useMemo(
    () => prayerTracker.filter((p) => isPrayerStatusComplete(p.status)).length,
    [prayerTracker],
  );

  const completedTodayStandard = useMemo(
    () => habitsDueToday.filter((h) => isHabitDoneToday(h.id)).length,
    [habitsDueToday, isHabitDoneToday],
  );

  const todayHabitTotal = 5 + habitsDueToday.length;
  const todayHabitCompleted = completedTodayPrayers + completedTodayStandard;

  // Shows exactly one prayer: the most recently-passed one if it hasn't been
  // logged yet (so the user can mark it), otherwise the next upcoming prayer —
  // which also covers the case where nothing has passed yet today (before Fajr).
  const lastPrayerSlot = useMemo(() => {
    const now = today.getTime();
    const eligible = prayerTimesList.filter((t) => t.name !== 'Sunrise');

    const past = eligible.filter((t) => t.time.getTime() <= now);
    const rawLastSlot = past.reduce<(typeof prayerTimesList)[number] | undefined>((latest, cur) => {
      if (!latest) return cur;
      return cur.time.getTime() >= latest.time.getTime() ? cur : latest;
    }, undefined);

    const rawLastDone = rawLastSlot
      ? isPrayerStatusComplete(prayerTracker.find((p) => p.prayerName === rawLastSlot.name)?.status)
      : false;

    if (rawLastSlot && !rawLastDone) return rawLastSlot;

    // Either nothing has passed yet today, or the last one is already logged —
    // show the next upcoming prayer instead.
    const future = eligible
      .filter((t) => t.time.getTime() > now)
      .sort((a, b) => a.time.getTime() - b.time.getTime());
    if (future.length > 0) return future[0];

    // All of today's prayers have passed (post-Isha) — fall back to the
    // already-computed next prayer (tomorrow's Fajr).
    if (nextPrayerKey && nextPrayerTime) {
      const name = nextPrayerKey.charAt(0).toUpperCase() + nextPrayerKey.slice(1);
      return { name, time: nextPrayerTime, isNext: true };
    }

    return rawLastSlot;
  }, [prayerTimesList, today, prayerTracker, nextPrayerKey, nextPrayerTime]);

  const lastPrayerTrackerItem = useMemo(
    () => (lastPrayerSlot ? prayerTracker.find((p) => p.prayerName === lastPrayerSlot.name) : undefined),
    [prayerTracker, lastPrayerSlot],
  );

  const lastPrayerDone = isPrayerStatusComplete(lastPrayerTrackerItem?.status);
  const lastPrayerCanTick = !!lastPrayerTrackerItem;

  const dueTodayIncompleteHabits = useMemo(
    () => habitsDueToday.filter((h) => !isHabitDoneToday(h.id)),
    [habitsDueToday, isHabitDoneToday],
  );

  const dueTodayBundleCount = useMemo(() => {
    return tasksDueTodayOnly.length + dueTodayIncompleteHabits.length;
  }, [tasksDueTodayOnly.length, dueTodayIncompleteHabits]);


  const screenChart = useMemo(() => {
    const dayMinutes = 24 * 60;
    const elapsed = Math.min(dayMinutes, Math.max(0, today.getHours() * 60 + today.getMinutes()));
    const sleep = Math.min(dayMinutes, Math.max(0, todaySleepMinutes || 0));
    const pc = Math.max(0, todayScreentime.pcMinutes || 0);
    const phone = Math.max(0, todayScreentime.phoneMinutes || 0);
    const web = Math.max(0, todayScreentime.webMinutes || 0);
    const other = Math.max(0, todayScreentime.otherMinutes || 0);
    const rawUsed = pc + phone + web + other;

    // Use the mathematically exact overlap computed from the timeline blocks
    const exactOverlapMinutes = Math.round(timelineBlocks.overlap.reduce((sum, b) => sum + (b.end - b.start), 0));
    const overlapDisplay = exactOverlapMinutes;

    let adjustedPc = pc;
    let adjustedPhone = phone;
    let adjustedWeb = web;
    let adjustedOther = other;

    if (overlapDisplay > 0) {
      const activeTotal = pc + phone + web;
      const pcRatio = activeTotal > 0 ? pc / activeTotal : 0.4;
      const phoneRatio = activeTotal > 0 ? phone / activeTotal : 0.4;
      const webRatio = activeTotal > 0 ? web / activeTotal : 0.2;
      adjustedPc = Math.max(0, pc - overlapDisplay * pcRatio);
      adjustedPhone = Math.max(0, phone - overlapDisplay * phoneRatio);
      adjustedWeb = Math.max(0, web - overlapDisplay * webRatio);
    }

    const used = adjustedPc + adjustedPhone + adjustedWeb + adjustedOther + overlapDisplay;
    const accounted = Math.min(dayMinutes, sleep + used);
    const rest = Math.max(0, dayMinutes - accounted);

    const pct = (minutes: number) => `${Math.max(0, Math.min(100, (minutes / dayMinutes) * 100))}%`;
    const activeUseRatio = elapsed > 0 ? used / elapsed : 0;
    const status =
      elapsed >= 120 && activeUseRatio >= 0.75
        ? 'High screentime pace'
        : elapsed >= 120 && activeUseRatio >= 0.55
          ? 'Watch your pace'
          : 'Healthy pace';
    return {
      pc: adjustedPc,
      phone: adjustedPhone,
      web: adjustedWeb,
      other: adjustedOther,
      sleep,
      used,
      accounted,
      rawUsed,
      elapsed,
      rest,
      overlapAdjusted: rawUsed > used,
      status,
      statusTone: status === 'High screentime pace' ? 'bad' : status === 'Watch your pace' ? 'warn' : 'good',
      nowPct: pct(elapsed),
      sleepPct: pct(sleep),
      pcPct: pct(adjustedPc),
      phonePct: pct(adjustedPhone),
      webPct: pct(adjustedWeb),
      overlapPct: pct(overlapDisplay),
      overlap: overlapDisplay,
      otherPct: pct(adjustedOther),
      restPct: pct(rest),
    };
  }, [today, todayScreentime.pcMinutes, todayScreentime.phoneMinutes, todayScreentime.webMinutes, todayScreentime.otherMinutes, todaySleepMinutes, timelineBlocks]);

  const progressMarkerClusters = useMemo(() => {
    const dayMinutes = 24 * 60;
    const pct = (minutes: number) => `${Math.max(0, Math.min(100, (minutes / dayMinutes) * 100))}%`;
    const elapsed = Math.min(dayMinutes, Math.max(0, today.getHours() * 60 + today.getMinutes()));
    const formatMinutesAsTime = (minutes: number) => {
      const d = new Date();
      d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      return format(d, 'h:mm a');
    };
    const rawMarkers: { id: string; minutes: number; kind: DueKind; color?: string; name: string; timeStr: string; isCompleted?: boolean }[] = [];

    for (const habit of habitsDueToday) {
      const log = todayLogs.find((l) => l.habit_id === habit.id && l.date === todayStr && l.completed);
      if (!log) continue;

      // Debug: check what completed_at value we're getting from the log
      const minutes = isoToDayMinutes(log.completed_at) ?? timeStringToMinutes(habit.time) ?? elapsed;
      rawMarkers.push({
        id: `habit-${habit.id}`,
        minutes,
        kind: 'habit',
        color: habit.color,
        name: habit.title,
        timeStr: formatMinutesAsTime(minutes),
        isCompleted: true
      });
    }

    for (const task of completedTasks) {
      if (task.is_wont_do) continue;
      if (!task.completed_at || format(new Date(task.completed_at), 'yyyy-MM-dd') !== todayStr) continue;
      
      const isCalendarEvent = !!(task.calendar_source_key || task.calendar_event_id);
      const minutes = isoToDayMinutes(task.completed_at) ?? timeStringToMinutes(task.due_time) ?? elapsed;
      rawMarkers.push({
        id: `task-${task.id}`,
        minutes,
        kind: isCalendarEvent ? 'event' : 'task',
        color: isCalendarEvent ? '#0ea5e9' : undefined,
        name: task.title,
        timeStr: formatMinutesAsTime(minutes),
        isCompleted: true
      });
    }

    for (const item of upcomingItems) {
      if (item.kind === 'event') {
        const parsedStart = parseISO(item.start_time);
        if (!isToday(parsedStart)) continue;
        const parsedEnd = parseISO(item.end_time || item.start_time);
        
        const eventKey = item.type === 'ical' ? `ical:${item.id.replace('event-', '')}` : `event:${item.id.replace('event-', '')}`;
        const eventIdToCheck = item.originalId || item.id.replace('event-', '');
        const eventDateToCheck = format(parsedStart, 'yyyy-MM-dd');
        const linkedTask = completedTasks.find((t) => 
          (t.calendar_source_key === eventKey || t.calendar_event_id === eventIdToCheck) &&
          t.due_date === eventDateToCheck
        );
        const isManuallyDone = !!linkedTask?.is_completed;
        const isAutoDone = parsedEnd < today;
        
        // Add auto-done events if they haven't been manually toggled yet
        if (!isManuallyDone && isAutoDone) {
          const minutes = parsedEnd.getHours() * 60 + parsedEnd.getMinutes();
          rawMarkers.push({
            id: item.id,
            minutes,
            kind: 'event',
            color: item.color || '#0ea5e9',
            name: item.title,
            timeStr: formatMinutesAsTime(minutes),
            isCompleted: true
          });
        }
      }
    }

    for (const prayer of prayerTracker) {
      if (!isPrayerStatusComplete(prayer.status)) continue;
      const prayerTime = prayerTimesList.find((p) => p.name === prayer.prayerName)?.time;
      const minutes = isoToDayMinutes(prayer.prayedAt) ?? (prayerTime ? prayerTime.getHours() * 60 + prayerTime.getMinutes() : elapsed);
      rawMarkers.push({ id: `prayer-${prayer.prayerHabitId}`, minutes, kind: 'prayer', name: `${prayer.prayerName} prayer`, timeStr: formatMinutesAsTime(minutes), isCompleted: true });
    }

    rawMarkers.sort((a, b) => a.minutes - b.minutes);

    const clusters: { id: string; leftPct: string; markers: typeof rawMarkers }[] = [];
    const grouped: (typeof rawMarkers)[] = [];
    for (const marker of rawMarkers) {
      const lastGroup = grouped[grouped.length - 1];
      if (lastGroup && marker.minutes - lastGroup[0].minutes <= 5) {
        lastGroup.push(marker);
      } else {
        grouped.push([marker]);
      }
    }

    for (const group of grouped) {
      clusters.push({
        id: group[0].id,
        leftPct: pct(group[0].minutes),
        markers: group,
      });
    }

    return clusters;
  }, [completedTasks, habitsDueToday, prayerTimesList, prayerTracker, today, todayLogs, todayStr, upcomingItems]);

  const formatItemWhen = (item: (typeof upcomingItems)[0]) => {
    const isHabit = item.kind === 'habit';
    const insight = (isHabit && item.entityId) ? habitInsights[item.entityId] : undefined;
    const pct = insight ? insight.adherencePct : 0;
    const hasUsualTime = insight && insight.eventCount > 0 && insight.usualTimeLabel !== 'No usual time yet';

    if (item.allDay && item.kind === 'task' && isToday(parseISO(item.start_time))) {
      return 'All day';
    }

    let whenStr = isToday(parseISO(item.start_time))
      ? format(parseISO(item.start_time), 'h:mm a')
      : format(parseISO(item.start_time), 'EEE, MMM d · h:mm a');

    if (isHabit) {
      if (!item.allDay) {
        return `${pct}% · ${whenStr}`;
      }
      
      let prefix = isToday(parseISO(item.start_time)) ? '' : format(parseISO(item.start_time), 'EEE, MMM d · ');
      
      if (hasUsualTime && insight?.usualTimeLabel) {
        return `${pct}% · ${prefix}${insight.usualTimeLabel.replace(/^Usually\s+/i, '')}`;
      }
      
      return `${pct}% · ${prefix}Any time`;
    }

    return whenStr;
  };

  const upcomingItemsToday = useMemo(() => upcomingItems.filter((item) => isToday(parseISO(item.start_time))), [upcomingItems]);


  const hasDueTodayContent =
    overdueIncomplete.length > 0 ||
    tasksDueTodayOnly.length > 0 ||
    habitsDueToday.length > 0 ||
    !!lastPrayerSlot ||
    upcomingItemsToday.length > 0;

  const timelineRawItems: Array<{
    key: string;
    kind: DueKind;
    done: boolean;
    isPrayer: boolean;
    isAnytime: boolean;
    sortTime: number;
    element: React.ReactNode;
  }> = [];
  const addedKeys = new Set<string>();

  const getTodayTimestamp = (minutes: number) => {
    const d = new Date(today);
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return d.getTime();
  };

  // Prayer: participates in the sort — when done it sinks to the bottom,
  // when the next prayer slot arrives (undone) it jumps back to top.
  if (lastPrayerSlot) {


    timelineRawItems.push({
      key: 'prayer-current',
      kind: 'prayer',
      done: lastPrayerDone,
      isPrayer: true,
      isAnytime: false,
      sortTime: lastPrayerSlot.time.getTime(),
      element: (
        <li key="prayer-current">
          <DueTodayRow
            kind="prayer"
            title={`${lastPrayerSlot.name} prayer`}
            subtitle={
              lastPrayerTrackerItem?.prayedAt
                ? `${lastPrayerTrackerItem.status === 'Late' ? 'Late' : 'Prayed'} · ${format(parseISO(lastPrayerTrackerItem.prayedAt), 'h:mm a')}`
                : `At ${format(lastPrayerSlot.time, 'h:mm a')}`
            }
            done={lastPrayerDone}
            busy={prayerLoading}
            showToggle={lastPrayerCanTick}
            label={`Mark ${lastPrayerSlot.name} as prayed`}
            onToggle={lastPrayerTrackerItem ? () => togglePrayerStatus(lastPrayerTrackerItem, 'Prayed') : undefined}
            onClick={() => onSelectEntry({
              id: `prayer-${lastPrayerSlot.name}`,
              title: `${lastPrayerSlot.name} prayer`,
              label: `${lastPrayerSlot.name} prayer`,
              kind: 'prayer',
              done: lastPrayerDone,
              prayerName: lastPrayerSlot.name,
              prayedAt: lastPrayerTrackerItem?.prayedAt,
              scheduledAt: lastPrayerSlot.time.toISOString(),
            })}
            onContextMenu={(e) => handleOpenContextMenu(e, {
              id: `prayer-${lastPrayerSlot.name}`,
              title: `${lastPrayerSlot.name} prayer`,
              label: `${lastPrayerSlot.name} prayer`,
              kind: 'prayer',
              done: lastPrayerDone,
              prayerName: lastPrayerSlot.name,
              prayedAt: lastPrayerTrackerItem?.prayedAt,
              scheduledAt: lastPrayerSlot.time.toISOString(),
            }, 'prayer', lastPrayerDone)}
          />
        </li>
      ),
    });
  }

  overdueIncomplete.forEach((t) => {
    addedKeys.add(`task-${t.id}`);

    timelineRawItems.push({
      key: `task-${t.id}`,
      kind: 'task',
      done: false,
      isPrayer: false,
      isAnytime: false,
      sortTime: parseDueForSort(t),
      element: (
        <li key={`task-${t.id}`}>
          <DueTodayRow
            kind="task"
            title={t.title}
            subtitle={
              t.due_date
                ? `Overdue · ${format(parseISO(t.due_date.includes('T') ? t.due_date : `${t.due_date}T12:00:00`), 'MMM d')}${t.due_time && t.due_time.length >= 5 ? ` · ${format(new Date(`2000-01-01T${t.due_time.slice(0, 5)}`), 'h:mm a')}` : ''}`
                : 'Overdue'
            }
            done={false}
            busy={(toggleTask.isPending && toggleTask.variables === t.id) || (rescueTask.isPending && rescueTask.variables?.id === t.id)}
            showToggle
            label={`Complete overdue task ${t.title}`}
            onToggle={() => toggleTask.mutate(t.id)}
            onClick={() => onSelectEntry({ ...t, kind: 'task' })}
            onContextMenu={(e) => handleOpenContextMenu(e, { ...t, kind: 'task' }, 'task', false, false)}
            onRescue={() => rescueTask.mutate(t)}
            balance={pointsBalance}
            rescueCost={pointsConfig.taskRescueCost}
            subtasks={t.subtasks}
            onToggleSubtask={(subtaskId) => toggleTask.mutate(subtaskId)}
          />
        </li>
      ),
    });
  });

  tasksDueTodayOnly.forEach((t) => {
    addedKeys.add(`task-${t.id}`);

    
    const minutes = t.due_time ? (timeStringToMinutes(t.due_time) ?? null) : null;
    const sortTime = minutes !== null ? getTodayTimestamp(minutes) : Infinity;

    timelineRawItems.push({
      key: `task-${t.id}`,
      kind: 'task',
      done: false,
      isPrayer: false,
      isAnytime: !t.due_time,
      sortTime,
      element: (
        <li key={`task-${t.id}`}>
          <DueTodayRow
            kind="task"
            title={t.title}
            subtitle={t.due_time && t.due_time.length >= 5 ? format(new Date(`2000-01-01T${t.due_time.slice(0, 5)}`), 'h:mm a') : 'Any time'}
            done={false}
            busy={toggleTask.isPending && toggleTask.variables === t.id}
            showToggle
            label={`Complete task ${t.title}`}
            onToggle={() => toggleTask.mutate(t.id)}
            onClick={() => onSelectEntry({ ...t, kind: 'task' })}
            onContextMenu={(e) => handleOpenContextMenu(e, { ...t, kind: 'task' }, 'task', false, false)}
            subtasks={t.subtasks}
            onToggleSubtask={(subtaskId) => toggleTask.mutate(subtaskId)}
          />
        </li>
      ),
    });
  });

  habitsDueToday.forEach((h) => {
    addedKeys.add(`habit-${h.id}`);
    const done = isHabitDoneToday(h.id);
    
    const insight = habitInsights[h.id];
    const pct = insight ? insight.adherencePct : 0;
    const hasUsualTime = insight && insight.eventCount > 0 && insight.usualTimeLabel !== 'No usual time yet';
    
    let timeStr = 'Any time';
    let minutes: number | null = null;
    let isAnytime = true;
    
    if (done) {
      const log = todayLogs.find((l) => l.habit_id === h.id && l.date === todayStr && l.completed);
      if (log && log.completed_at) {
        timeStr = format(parseISO(log.completed_at), 'h:mm a');
        minutes = isoToDayMinutes(log.completed_at);
        isAnytime = false;
      } else if (h.time && h.time.length >= 5) {
        timeStr = format(new Date(`2000-01-01T${h.time.slice(0, 5)}`), 'h:mm a');
        minutes = timeStringToMinutes(h.time);
        isAnytime = false;
      }
    } else {
      if (h.time && h.time.length >= 5) {
        timeStr = format(new Date(`2000-01-01T${h.time.slice(0, 5)}`), 'h:mm a');
        minutes = timeStringToMinutes(h.time);
        isAnytime = false;
      } else if (hasUsualTime && insight?.usualTimeLabel) {
        timeStr = insight.usualTimeLabel.replace(/^Usually\s+/i, '');
        minutes = habitAverages[h.id] ?? null;
        isAnytime = false;
      }
    }

    const sortTime = minutes !== null ? getTodayTimestamp(minutes) : Infinity;
    const subtitle = `${pct}% · ${timeStr}`;

    timelineRawItems.push({
      key: `habit-${h.id}`,
      kind: 'habit',
      done,
      isPrayer: false,
      isAnytime,
      sortTime,
      element: (
        <li key={`habit-${h.id}`}>
          <DueTodayRow
            kind="habit"
            title={h.title}
            subtitle={subtitle}
            done={done}
            busy={logHabit.isPending && logHabit.variables?.habitId === h.id}
            showToggle
            label={`Log habit ${h.title}`}
            color={h.color}
            onToggle={() => logHabit.mutate({ habitId: h.id, date: todayStr, completed: !done })}
            onClick={() => onSelectEntry({ ...h, kind: 'habit', entityId: h.id })}
            onContextMenu={(e) => handleOpenContextMenu(e, { ...h, kind: 'habit', entityId: h.id }, 'habit', done)}
          />
        </li>
      ),
    });
  });

  upcomingItemsToday.forEach((item) => {
    const key = item.kind === 'task' || item.kind === 'habit'
      ? `${item.kind}-${item.entityId}`
      : item.id;

    if (addedKeys.has(key)) return;
    addedKeys.add(key);



    const parsedStart = parseISO(item.start_time);
    const subtitle = formatItemWhen(item);
    const isTask = item.kind === 'task';
    const isHabit = item.kind === 'habit';
    const isEvent = item.kind === 'event';
    const showToggle = isTask || isHabit || isEvent;

    let linkedTask: any = null;
    let isManuallyDone = false;
    let sortTime = Infinity;
    let isAnytime = !!item.allDay;

    if (isEvent) {
      const eventKey = item.type === 'ical' ? `ical:${item.id.replace('event-', '')}` : `event:${item.id.replace('event-', '')}`;
      const eventIdToCheck = item.originalId || item.id.replace('event-', '');
      const eventDateToCheck = format(parsedStart, 'yyyy-MM-dd');
      linkedTask = completedTasks.find((t) => 
        (t.calendar_source_key === eventKey || t.calendar_event_id === eventIdToCheck) &&
        t.due_date === eventDateToCheck
      ) 
        || todayTasks.find((t) => 
          (t.calendar_source_key === eventKey || t.calendar_event_id === eventIdToCheck) &&
          t.due_date === eventDateToCheck
        )
        || overdueTasks.find((t) => 
          (t.calendar_source_key === eventKey || t.calendar_event_id === eventIdToCheck) &&
          t.due_date === eventDateToCheck
        );

      if (linkedTask && linkedTask.is_completed) {
        isManuallyDone = true;
      }

      const parsedEnd = parseISO(item.end_time || item.start_time);

      if (today < parsedStart) {
        sortTime = parsedStart.getTime();
      } else {
        sortTime = parsedEnd.getTime();
      }
    } else {
      if (!isAnytime) {
        sortTime = parsedStart.getTime();
      }
    }

    const isDone = isTask
      ? !!item.is_completed
      : isHabit
        ? isHabitDoneToday(item.entityId || '')
        : Boolean(item.is_completed || isManuallyDone);

    timelineRawItems.push({
      key: item.id,
      kind: item.kind as DueKind,
      done: isDone,
      isPrayer: false,
      isAnytime,
      sortTime,
      element: (
        <li key={item.id}>
          <DueTodayRow
            kind={item.kind as DueKind}
            title={item.title}
            subtitle={subtitle}
            done={isDone}
            busy={
              isTask
                ? toggleTask.isPending && toggleTask.variables === item.entityId
                : isHabit
                  ? logHabit.isPending && logHabit.variables?.habitId === item.entityId
                  : toggleCalendarEvent.isPending || (toggleTask.isPending && toggleTask.variables === item.entityId)
            }
            showToggle={showToggle}
            label={isTask ? `Complete task ${item.title}` : isHabit ? `Log habit ${item.title}` : isEvent ? `Complete event ${item.title}` : ''}
            color={item.color}
            onClick={() => onSelectEntry(item)}
            onToggle={
              isTask && item.entityId
                ? () => toggleTask.mutate(item.entityId!)
                : isHabit && item.entityId
                  ? () => logHabit.mutate({ habitId: item.entityId!, date: format(parsedStart, 'yyyy-MM-dd'), completed: true })
                  : isEvent
                    ? () => handleToggleCalendarItem(item, isDone)
                    : undefined
            }
            onContextMenu={(e) => handleOpenContextMenu(e, item, item.kind as DueKind, isDone, !!(item as any).is_wont_do)}
          />
        </li>
      ),
    });
  });

  completedTasks.forEach((t) => {
    if (t.is_wont_do) return;
    if (!t.completed_at || format(new Date(t.completed_at), 'yyyy-MM-dd') !== todayStr) return;
    if (t.calendar_source_key || t.calendar_event_id) return;
    const key = `task-${t.id}`;
    if (addedKeys.has(key)) return;
    addedKeys.add(key);

    const sortTime = t.completed_at ? parseISO(t.completed_at).getTime() : Infinity;

    timelineRawItems.push({
      key,
      kind: 'task',
      done: true,
      isPrayer: false,
      isAnytime: false,
      sortTime,
      element: (
        <li key={key}>
          <DueTodayRow
            kind="task"
            title={t.title}
            subtitle={t.completed_at ? format(parseISO(t.completed_at), 'h:mm a') : (t.due_time && t.due_time.length >= 5 ? format(new Date(`2000-01-01T${t.due_time.slice(0, 5)}`), 'h:mm a') : 'Any time')}
            done={true}
            busy={toggleTask.isPending && toggleTask.variables === t.id}
            showToggle
            label={`Complete task ${t.title}`}
            onToggle={() => toggleTask.mutate(t.id)}
            onClick={() => onSelectEntry({ ...t, kind: 'task' })}
            onContextMenu={(e) => handleOpenContextMenu(e, { ...t, kind: 'task' }, 'task', true, !!t.is_wont_do)}
          />
        </li>
      ),
    });
  });

  const doneItems = timelineRawItems.filter((item) => item.done);
  const todoItems = timelineRawItems.filter((item) => !item.done);

  doneItems.sort((a, b) => a.sortTime - b.sortTime);

  const activePrayerItem = todoItems.find((item) => item.isPrayer);

  const nowMs = today.getTime();
  const futureScheduledTodo = todoItems.filter(
    (item) => !item.isPrayer && !item.isAnytime && item.sortTime !== Infinity && item.sortTime >= nowMs
  );

  let upNextItem: typeof timelineRawItems[number] | undefined = undefined;
  if (futureScheduledTodo.length > 0) {
    futureScheduledTodo.sort((a, b) => a.sortTime - b.sortTime);
    upNextItem = futureScheduledTodo[0];
  }

  const remainingTodo = todoItems.filter(
    (item) => item !== activePrayerItem && item !== upNextItem
  );
  remainingTodo.sort((a, b) => a.sortTime - b.sortTime);

  const sortedTodoItems: typeof timelineRawItems = [];
  if (activePrayerItem) {
    sortedTodoItems.push(activePrayerItem);
  }
  if (upNextItem) {
    sortedTodoItems.push(upNextItem);
  }
  sortedTodoItems.push(...remainingTodo);

  const timelineItems = [...sortedTodoItems, ...doneItems];

  const habitAdherencePct = todayHabitTotal > 0 ? Math.round((todayHabitCompleted / todayHabitTotal) * 100) : 0;

  let sleepTimeStr = '';
  if (avgBedtimeMinutes !== null && avgBedtimeMinutes !== undefined) {
    const elapsed = Math.min(24 * 60, Math.max(0, today.getHours() * 60 + today.getMinutes()));
    let remaining = avgBedtimeMinutes - elapsed;
    if (remaining < 0) remaining += 24 * 60;
    sleepTimeStr = ` · ${Math.round(remaining / 60)}h until sleep`;
  }

  // Today's four numbers, each measured against its target. One source for the
  // "Today's targets" card (the old icon tiles repeated the same figures).
  const tone = (good: boolean, ok: boolean, hasValue = true): 'good' | 'ok' | 'bad' | 'neutral' =>
    !hasValue ? 'neutral' : good ? 'good' : ok ? 'ok' : 'bad';
  const TONE_TEXT = { good: 'text-success', ok: 'text-warning', bad: 'text-danger', neutral: 'text-ink-3' } as const;
  const TONE_BAR = { good: 'bg-success', ok: 'bg-warning', bad: 'bg-danger', neutral: 'bg-separator' } as const;

  const tasksDoneToday = completedTasks.filter(t => !t.is_wont_do && t.completed_at && format(new Date(t.completed_at), 'yyyy-MM-dd') === todayStr && !t.calendar_source_key && !t.calendar_event_id).length;
  const tasksAllDue = tasksDoneToday + tasksDueTodayOnly.length;
  const tasksPct = tasksAllDue > 0 ? Math.round((tasksDoneToday / tasksAllDue) * 100) : 100;
  const habitsPct = todayHabitTotal > 0 ? Math.round((todayHabitCompleted / todayHabitTotal) * 100) : 100;
  const sleepHours = lastNightSleep ? lastNightSleep / 60 : 0;
  const SLEEP_TARGET_H = 7.5;
  const screenHours = todayScreentime.totalMinutes > 0 ? todayScreentime.totalMinutes / 60 : 0;
  const SCREEN_TARGET_H = 4;

  const todayStats = [
    {
      key: 'tasks', to: '/tasks', label: 'Tasks', tour: undefined as string | undefined, private: false,
      num: dueTodayBundleCount as number | null, decimals: 0, unit: 'left',
      displayText: null as string | null,
      detail: `${tasksDoneToday}/${tasksAllDue} done`,
      tooltip: `Tasks: ${tasksDoneToday}/${tasksAllDue} done (${tasksPct}%)`,
      pct: tasksPct, tone: tone(tasksPct >= 80, tasksPct >= 40),
    },
    {
      key: 'habits', to: '/habits', label: 'Habits & Prayers', tour: 'metric-habits', private: false,
      num: todayHabitCompleted as number | null, decimals: 0, unit: `/${todayHabitTotal}`,
      displayText: null as string | null,
      detail: `${habitsPct}%`,
      tooltip: `Habits & Prayers: ${todayHabitCompleted}/${todayHabitTotal} (${habitsPct}%)`,
      pct: Math.min(100, habitsPct), tone: tone(habitsPct >= 80, habitsPct >= 50),
    },
    {
      key: 'sleep', to: '/sleep', label: 'Sleep', tour: undefined as string | undefined, private: true,
      num: null as number | null, decimals: 0, unit: '',
      displayText: lastNightSleep && lastNightSleep > 0 ? formatDurationMinutes(lastNightSleep) : '—',
      detail: lastNightSleep && lastNightSleep > 0 ? `target ${formatDurationMinutes(Math.round(SLEEP_TARGET_H * 60))}` : 'Tap to log sleep',
      tooltip: `Sleep: ${lastNightSleep && lastNightSleep > 0 ? formatDurationMinutes(lastNightSleep) : '0m'} (target ${formatDurationMinutes(Math.round(SLEEP_TARGET_H * 60))})`,
      pct: sleepHours > 0 ? Math.round(Math.min(100, (sleepHours / SLEEP_TARGET_H) * 100)) : 0,
      tone: tone(sleepHours >= 7, sleepHours >= 5.5, sleepHours > 0),
    },
    {
      key: 'screen', to: '/screentime', label: 'Screen time', tour: 'metric-screentime', private: true,
      num: null as number | null, decimals: 0, unit: '',
      displayText: todayScreentime.totalMinutes > 0 ? formatDurationMinutes(todayScreentime.totalMinutes) : '—',
      detail: todayScreentime.totalMinutes > 0 ? `limit ${formatDurationMinutes(SCREEN_TARGET_H * 60)}` : 'Connect tracker',
      tooltip: `Screen time: ${todayScreentime.totalMinutes > 0 ? formatDurationMinutes(todayScreentime.totalMinutes) : '0m'} (limit ${formatDurationMinutes(SCREEN_TARGET_H * 60)})`,
      pct: screenHours > 0 ? Math.round(Math.min(100, (screenHours / SCREEN_TARGET_H) * 100)) : 0,
      tone: tone(screenHours > 0 && screenHours <= SCREEN_TARGET_H, screenHours <= SCREEN_TARGET_H * 1.4, screenHours > 0),
    },
  ];

  return (
    <>
    <div className="flex flex-col gap-4 sm:gap-5 w-full">
      {/* Today Header & Points Balance */}
      <div className="flex items-center justify-between">
        <h1 id="qv-today-heading" className="text-heading font-semibold tracking-tight text-ink">
          Today
        </h1>
        <Link 
          to="/points" 
          className="flex items-center gap-1.5 text-label font-semibold text-warning hover:text-ink transition-colors"
        >
          <Coins className="size-3.5 text-warning" />
          <span className={cn(privacyMode && 'blur-sm')}>
            <AnimatedNumber value={Number(pointsBalance) || 0} /> pts
          </span>
        </Link>
      </div>

      {/* Daily Spiritual Banners: Hadith & Azkar: shares the same grid template as the
          Day progress / metrics row below so both rows line up to the same total width. */}
      <div data-tour="spiritual-banners" className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 items-stretch">
        <motion.div className="flex flex-col" {...rise(0)}>
          <HadithWidget className="h-full" />
        </motion.div>
        <motion.div className="flex flex-col" {...rise(1)}>
          <AzkarDashboardWidget className="h-full" />
        </motion.div>
      </div>

      <GettingStartedChecklist variant="web" />


      {/* Top row: 12 columns on desktop (day 5, targets 4, week 3), 2 columns on tablet, stacked on mobile */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* Col 1: Day Progress (First thing) */}
        <motion.section {...rise(2)} data-tour="day-progress" aria-labelledby="qv-day-progress-heading" className="fx-card rounded-card border border-separator bg-raised p-4 sm:p-5 flex flex-col justify-between md:col-span-2 lg:col-span-5 h-full">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
            <h2 id="qv-day-progress-heading" className="text-label text-ink-2 font-semibold whitespace-nowrap">
              Day progress
            </h2>
            <div className="flex items-center gap-x-2.5 gap-y-1 text-[13px] font-semibold text-ink-3 flex-wrap justify-end">
              <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-slate-500" /> Sleep</span>
              <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-sky-500" /> PC</span>
              <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-amber-500" /> Phone</span>
              <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-emerald-500" /> Web</span>
            </div>
          </div>
          <div className="flex items-baseline gap-x-5 gap-y-1 mb-4 flex-wrap">
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <p className={cn('text-xl font-semibold tabular-nums tracking-tight', privacyMode && 'blur-sm')}>
                {Math.round(screenChart.accounted / 60)}h
              </p>
              <p className="text-[13px] font-semibold text-ink-3">tracked</p>
            </div>
            
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <p className={cn('text-xl font-semibold tabular-nums tracking-tight', privacyMode && 'blur-sm')}>
                {Math.round(Math.max(0, screenChart.elapsed - screenChart.sleep) / 60)}h
              </p>
              <p className="text-[13px] font-semibold text-ink-3">awake</p>
            </div>
            
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <p className={cn('text-xl font-semibold tabular-nums tracking-tight text-ink-3', privacyMode && 'blur-sm')}>
                {Math.round(Math.max(0, screenChart.elapsed - screenChart.accounted) / 60)}h
              </p>
              <p className="text-[13px] font-semibold text-ink-3">free</p>
            </div>
          </div>

          <div dir="ltr"
            className="relative mt-1 h-6 w-full overflow-visible rounded-full bg-muted-foreground/10"
            aria-label={`Tracked ${formatDurationMinutes(screenChart.accounted)} of 24 hours`}
            onMouseLeave={() => setHoveredSegment(null)}
          >
            {(() => {
              const segs = [
                { id: 'seg-sleep', label: 'Sleep', mins: screenChart.sleep, cls: 'bg-slate-500/90' },
                { id: 'seg-pc', label: 'PC (Apps)', mins: screenChart.pc, cls: 'bg-sky-500/90' },
                { id: 'seg-phone', label: 'Phone (Apps)', mins: screenChart.phone, cls: 'bg-amber-500/90' },
                { id: 'seg-web', label: 'Web Browsing', mins: screenChart.web, cls: 'bg-emerald-500/90' },
                ...(screenChart.other > 0 ? [{ id: 'seg-other', label: 'Other', mins: screenChart.other, cls: 'bg-orange-500/90' }] : []),
                ...(screenChart.overlap > 0 ? [{ id: 'seg-overlap', label: 'Simultaneous PC & Phone', mins: screenChart.overlap, cls: 'bg-red-500/90' }] : []),
              ];
              let cursor = 0;
              const positioned = segs.map((seg) => {
                const wPct = Math.max(0, Math.min(100, (seg.mins / (24 * 60)) * 100));
                const center = Math.min(94, Math.max(6, cursor + wPct / 2));
                cursor += wPct;
                return { ...seg, width: `${wPct}%`, center: `${center}%`, text: formatDurationMinutes(seg.mins) };
              });
              const activeSeg = positioned.find((s) => s.id === hoveredSegment || s.id === activeTooltip);
              return (
                <>
                  {activeSeg && (
                    <div
                      className="pointer-events-none absolute bottom-full z-50 mb-2 -translate-x-1/2"
                      style={{ left: activeSeg.center }}
                    >
                      <div className="relative flex flex-col items-center justify-center rounded-control border border-separator bg-raised px-2.5 py-1 text-caption text-ink shadow-overlay whitespace-nowrap">
                        <span className="font-semibold">{activeSeg.label}</span>
                        <span className={cn('text-caption font-medium text-ink-2 tabular-nums', privacyMode && 'blur-sm')}>
                          {activeSeg.text}
                        </span>
                        <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-e border-separator bg-raised" />
                      </div>
                    </div>
                  )}
                  <div className="fx-wipe flex h-full w-full overflow-hidden rounded-full">
                    {positioned.map((seg) => (
                      <div
                        key={seg.id}
                        className={cn(seg.cls, 'h-full transition-[width,filter] duration-300 cursor-pointer hover:brightness-110', privacyMode && 'blur-sm')}
                        style={{ width: seg.width }}
                        title={`${seg.label}: ${seg.text}`}
                        onMouseEnter={() => setHoveredSegment(seg.id)}
                        onClick={() => handleTooltipClick(seg.id)}
                      />
                    ))}
                  </div>
                </>
              );
            })()}

            {progressMarkerClusters.map((cluster) => (
              <div
                key={cluster.id}
                className="absolute inset-y-0 flex gap-[2px]"
                style={{ left: cluster.leftPct, transform: 'translateX(-2.5px)' }}
              >
                {cluster.markers.map((marker) => (
                  <div
                    key={marker.id}
                    className="group relative h-full w-[5px] cursor-crosshair sm:hover:z-50 shrink-0"
                    onClick={() => handleTooltipClick(marker.id)}
                  >
                    <div
                      className={cn(
                        'h-full w-full rounded-[1px] ring-[0.5px] ring-background transition-transform group-hover:scale-x-150',
                        marker.isCompleted ? 'opacity-90' : 'opacity-40 border-dashed',
                        !marker.color && marker.kind === 'prayer' && 'bg-slate-50',
                        !marker.color && marker.kind === 'habit' && 'bg-emerald-50',
                        !marker.color && marker.kind === 'task' && 'bg-yellow-400',
                      )}
                      style={marker.color ? { backgroundColor: marker.color, filter: marker.isCompleted ? 'brightness(1.5)' : undefined } : undefined}
                    />
                    {/* Tooltip */}
                    <div className={cn(
                      "pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 -translate-x-1/2 transition-opacity duration-300",
                      activeTooltip === marker.id ? "opacity-100" : "opacity-0 sm:group-hover:opacity-100"
                    )}>
                      <div className="relative flex flex-col items-center justify-center rounded-control border border-separator bg-raised px-2.5 py-1.5 text-caption text-ink shadow-overlay whitespace-nowrap">
                        <span className="font-semibold">{marker.name}</span>
                        <span className="text-caption text-ink-3 font-medium mt-0.5">{marker.timeStr}</span>
                        <div className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-e border-separator bg-raised" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}

            <span
              className="fx-now pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 rounded-full bg-foreground/80 text-ink"
              style={{ left: screenChart.nowPct }}
              aria-hidden
            />

            {/* Time Indicators */}
            <div className="pointer-events-none absolute -bottom-5 start-0 end-0 h-4">
              <span className="absolute start-[0%] text-caption font-bold text-ink-3">12am</span>
              <span className="absolute left-[25%] -translate-x-1/2 text-caption font-bold text-ink-3">6am</span>
              <span className="absolute left-[50%] -translate-x-1/2 text-caption font-bold text-ink-3">12pm</span>
              <span className="absolute left-[75%] -translate-x-1/2 text-caption font-bold text-ink-3">6pm</span>
              <span className="absolute end-[0%] text-caption font-bold text-ink-3">12am</span>
            </div>
          </div>
          <div className="mt-7 flex items-center justify-between gap-2 text-[13px] font-semibold text-ink-3">
            <span>24h clock</span>
            <span className={cn('tabular-nums font-bold text-foreground/60', privacyMode && 'blur-sm')}>
              {habitAdherencePct}% adherence{sleepTimeStr}
            </span>
          </div>

          <div className="mt-auto pt-3 border-t border-separator/60 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { label: 'Sleep', mins: screenChart.sleep, dot: 'bg-slate-500' },
              { label: 'PC', mins: screenChart.pc, dot: 'bg-sky-500' },
              { label: 'Phone', mins: screenChart.phone, dot: 'bg-amber-500' },
              { label: 'Web', mins: screenChart.web, dot: 'bg-emerald-500' },
            ].map((item) => (
              <div key={item.label} className="min-w-0">
                <div className="flex items-center gap-1.5 text-caption font-medium text-ink-3">
                  <span className={cn('size-1.5 rounded-full shrink-0', item.dot)} />
                  <span className="truncate">{item.label}</span>
                </div>
                <p className={cn('mt-0.5 text-[13px] font-semibold tabular-nums text-ink', privacyMode && 'blur-sm')}>
                  {formatDurationMinutes(item.mins)}
                </p>
              </div>
            ))}
          </div>
        </motion.section>

        {/* Today's targets: one block per number, each against its target */}
        <motion.section {...rise(3)} data-tour="metric-cards" aria-labelledby="qv-targets-heading" className="fx-card rounded-card border border-separator bg-raised p-4 sm:p-5 flex flex-col lg:col-span-4 h-full">
          <h2 id="qv-targets-heading" className="text-label font-semibold text-ink-2 mb-2">
            Today's targets
          </h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 flex-1 content-between">
            {todayStats.map((stat, statIndex) => (
              <Link
                key={stat.key}
                to={stat.to}
                title={stat.tooltip}
                data-tour={stat.tour}
                data-ds
                className="ds-t flex flex-col gap-1 rounded-control p-1.5 -mx-1 hover:bg-hover"
              >
                <span className="text-[13px] font-medium text-ink-3">{stat.label}</span>
                <span className={cn('flex items-baseline gap-1 leading-none', stat.private && privacyMode && 'blur-sm')}>
                  <span className="text-heading font-semibold tabular-nums tracking-tight text-ink">
                    {stat.displayText !== null ? stat.displayText : stat.num === null ? '-' : <AnimatedNumber value={stat.num} decimals={stat.decimals} />}
                  </span>
                  {stat.unit && <span className="text-label font-medium text-ink-3">{stat.unit}</span>}
                </span>
                <div className="relative" title={stat.tooltip}>
                  <GrowBar
                    pct={stat.pct}
                    delay={0.35 + statIndex * 0.08}
                    className={cn(TONE_BAR[stat.tone], stat.private && privacyMode && 'blur-sm')}
                  />
                </div>
                <span className={cn('text-[13px] font-semibold tabular-nums', TONE_TEXT[stat.tone], stat.private && privacyMode && 'blur-sm')}>
                  {stat.detail}
                </span>
              </Link>
            ))}
          </div>
        </motion.section>

        {/* This week: habit adherence per day */}
        <motion.section {...rise(4)} data-tour="weekly-habits" aria-labelledby="qv-weekly-adherence-heading" className="fx-card rounded-card border border-separator bg-raised p-4 sm:p-5 flex flex-col lg:col-span-3 h-full">
          <h2 id="qv-weekly-adherence-heading" className="text-label font-semibold text-ink-2">
            This week
          </h2>
          <p className="mt-3 flex items-baseline gap-1.5 leading-none">
            <span className={cn(
              'text-heading font-semibold tabular-nums tracking-tight',
              weekAdherence >= 80 ? 'text-success' : weekAdherence >= 50 ? 'text-warning' : 'text-danger'
            )}>
              <AnimatedNumber value={weekAdherence} />%
            </span>
            <span className="text-[13px] font-medium text-ink-3">average adherence</span>
          </p>
          <div className="mt-4 flex flex-1 items-stretch gap-1.5 min-h-[116px]">
            {dailyAdherence.map((day, i) => {
              if (!day) {
                const d = new Date();
                d.setDate(d.getDate() - (dailyAdherence.length - 1 - i));
                return (
                  <div key={i} className="flex-1 flex flex-col gap-1.5">
                    <div className="flex-1 flex items-end rounded-sm bg-sunken/70 overflow-hidden">
                      <div className="w-full h-[3px] rounded-sm bg-separator" />
                    </div>
                    <span className="text-center text-caption font-medium text-ink-3">
                      {format(d, 'EEE')[0]}
                    </span>
                  </div>
                );
              }
              const pct = day.adherence;
              const isToday = day.date === todayStr;
              const color = pct >= 80 ? 'bg-success' : pct >= 50 ? 'bg-warning' : 'bg-danger';
              return (
                <div key={day.date} className="flex-1 flex flex-col gap-1.5">
                  <div className="flex-1 flex items-end rounded-sm bg-sunken/70 overflow-hidden">
                    <div
                      className={cn('fx-grow-y w-full min-h-[3px] rounded-sm', color, !isToday && 'opacity-70')}
                      style={{ height: `${pct}%`, ['--fx-i' as string]: i }}
                      title={`${pct}%`}
                    />
                  </div>
                  <span className={cn('text-center text-caption', isToday ? 'font-bold text-ink' : 'font-medium text-ink-3')}>
                    {format(parseISO(day.date), 'EEE')[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.section>
      </div>

      {/* Row 2: Due Today Entries (3 Columns on Desktop) */}
      <motion.section
        {...rise(5)}
        data-tour="due-today"
        className="fx-rows rounded-card border border-separator bg-raised overflow-hidden w-full"
        aria-labelledby="qv-due-today-heading"
      >
        <div className="border-b border-separator px-4 py-3 sm:px-5 flex items-center justify-between gap-2">
          <h2 id="qv-due-today-heading" className="text-title font-semibold tracking-tight text-ink">
            Due today
          </h2>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link to="/calendar" className={QV_LINK_PILL}>
              Calendar
              <ArrowRight className={QV_LINK_ARROW} aria-hidden />
            </Link>
            <Link to="/tasks" className={QV_LINK_PILL}>
              Tasks
              <ArrowRight className={QV_LINK_ARROW} aria-hidden />
            </Link>
          </div>
        </div>

        <div className="p-3 sm:p-4">
          {!hasDueTodayContent ? (
            <div className="flex flex-col items-center gap-2.5 py-7 text-center">
              <p className="text-label text-ink-2">Nothing due yet today. Anchor your next block around Salah.</p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link
                  to="/tasks?quick=add"
                  className="inline-flex items-center gap-1.5 rounded-control border border-separator bg-sunken px-3 py-1.5 text-xs font-semibold text-ink hover:bg-hover transition-colors"
                >
                  + Add task for today
                </Link>
                <Link
                  to="/habits"
                  className="inline-flex items-center gap-1.5 rounded-control border border-separator px-3 py-1.5 text-xs font-medium text-ink-2 hover:text-ink hover:bg-hover transition-colors"
                >
                  Habits &amp; Prayers
                </Link>
              </div>
            </div>
          ) : (
            <ul ref={parent} className="space-y-2 lg:space-y-0 lg:grid lg:grid-cols-3 lg:gap-2.5">
              {timelineItems.map((item) => item.element)}
            </ul>
          )}
        </div>
      </motion.section>
    </div>

    {/* Right-click context menu */}
    {contextMenu && typeof document !== 'undefined' && createPortal(
      <div
        ref={contextMenuRef}
        role="menu"
        aria-orientation="vertical"
        className="fixed z-[9999] min-w-[190px] rounded-card border border-separator bg-raised shadow-overlay overflow-hidden py-1"
        style={{
          top: `${contextMenu.y}px`,
          left: `${contextMenu.x}px`,
        }}
      >
        <div className="flex flex-col">
          {Boolean(contextMenu.entry?.title || contextMenu.entry?.name || contextMenu.entry?.label) && (
            <div className="px-3.5 py-1.5 border-b border-border/40 select-none max-w-[240px]">
              <p className="text-caption font-semibold text-muted-foreground/80 truncate">
                {contextMenu.kind === 'habit' ? 'Habit' : contextMenu.kind === 'prayer' ? 'Prayer' : contextMenu.kind === 'event' ? 'Event' : 'Task'}
              </p>
              <p className="text-xs font-medium text-foreground truncate mt-0.5">
                {contextMenu.entry.title || contextMenu.entry.name || contextMenu.entry.label}
              </p>
            </div>
          )}

          <div className="py-1">
            <button
              type="button"
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-foreground hover:bg-accent/60 transition-colors text-start"
              onClick={() => {
                onSelectEntry(contextMenu.entry);
                setContextMenu(null);
              }}
            >
              <MoreVertical className="size-3.5 text-muted-foreground shrink-0" />
              {contextMenu.kind === 'habit' ? 'View insights' : 'Open details'}
            </button>

            <button
              type="button"
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-foreground hover:bg-accent/60 transition-colors text-start"
              onClick={() => {
                const { entry, kind, isDone } = contextMenu;
                if (kind === 'task') {
                  const taskId = entry.id || entry.entityId;
                  if (taskId) toggleTask.mutate(taskId);
                } else if (kind === 'habit') {
                  const habitId = entry.entityId || entry.id;
                  if (habitId) logHabit.mutate({ habitId, date: todayStr, completed: !isDone });
                } else if (kind === 'prayer') {
                  if (lastPrayerTrackerItem) {
                    togglePrayerStatus(lastPrayerTrackerItem, 'Prayed');
                  }
                } else if (kind === 'event') {
                  void handleToggleCalendarItem(entry, isDone);
                }
                setContextMenu(null);
              }}
            >
              <CheckCircle2 className="size-3.5 text-primary shrink-0" />
              {contextMenu.isDone
                ? 'Mark incomplete'
                : contextMenu.kind === 'habit'
                  ? 'Log habit'
                  : contextMenu.kind === 'prayer'
                    ? 'Mark prayed'
                    : 'Complete'}
            </button>

            <button
              type="button"
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors text-start"
              onClick={() => {
                const title = contextMenu.entry?.title || contextMenu.entry?.name || contextMenu.entry?.label || '';
                if (title && navigator.clipboard) {
                  void navigator.clipboard.writeText(title);
                }
                setContextMenu(null);
              }}
            >
              <Copy className="size-3.5 shrink-0" />
              Copy title
            </button>

            {contextMenu.kind === 'task' && !contextMenu.isDone && !contextMenu.isWontDo && (
              <button
                type="button"
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-accent/60 transition-colors text-start"
                onClick={() => {
                  const taskId = contextMenu.entry.id || contextMenu.entry.entityId;
                  if (taskId) {
                    updateTask.mutate({
                      id: taskId,
                      data: { is_completed: true, is_wont_do: true, completed_at: new Date().toISOString() },
                    });
                  }
                  setContextMenu(null);
                }}
              >
                <X className="size-3.5 shrink-0" />
                Not going to do
              </button>
            )}

            {contextMenu.kind === 'task' && (
              <>
                <div className="h-px bg-border/40 my-1" />
                <button
                  type="button"
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-rose-500 hover:bg-rose-500/10 transition-colors text-start"
                  onClick={() => {
                    const taskId = contextMenu.entry.id || contextMenu.entry.entityId;
                    const taskTitle = contextMenu.entry.title || 'Task';
                    if (taskId && window.confirm(`Delete "${taskTitle}"?`)) {
                      haptic('destructive');
                      deleteTask.mutate(taskId);
                    }
                    setContextMenu(null);
                  }}
                >
                  <Trash2 className="size-3.5 shrink-0" />
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      </div>,
      document.body
    )}
    </>
  );
}
