import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import {
  Moon, Monitor, CheckSquare, Flame, Wallet, Trophy, TrendingDown, TrendingUp,
  ChevronLeft, ChevronRight, Sparkles, Lightbulb, ChevronDown, ChevronUp,
  ArrowLeft, Coins,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area,
  LineChart, Line, Cell,
} from 'recharts';
import { cn, formatCurrency } from '../../lib/utils';
import { useUIStore } from '../../stores/useUIStore';
import { useWeeklyReport, useMonthlyReport, type ReportData } from '../../hooks/useReport';
import { checkWrapStatus } from '../../lib/wrapHelpers';
import { AnimatedCounter } from './AnimatedCounter';
import { SectionLoader } from '../ui';

// ── Helpers ──────────────────────────────────────────────────────────

function fmtMin(m: number): string {
  const h = Math.floor(m / 60);
  const mm = Math.round(m % 60);
  return h > 0 ? `${h}h ${mm}m` : `${mm}m`;
}
function fmtSec(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function DeltaBadge({ delta, invert }: { delta: number | null; invert?: boolean }) {
  if (delta == null) return null;
  const isPositive = invert ? delta <= 0 : delta >= 0;
  return (
    <span className={cn(
      'inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-md',
      isPositive ? 'bg-green-500/15 text-green-700 dark:text-green-500' : 'bg-red-500/15 text-red-700 dark:text-red-500'
    )}>
      {delta >= 0 ? '+' : ''}{Math.round(delta)}%
    </span>
  );
}

// ── Score Ring (SVG) ─────────────────────────────────────────────────

function ScoreRing({ score, size = 160 }: { score: number; size?: number }) {
  const r = (size - 16) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? '#22c55e' : score >= 60 ? '#f59e0b' : score >= 40 ? '#f97316' : '#ef4444';

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="report-ring-fill" style={{ '--ring-circumference': circumference, '--ring-target': offset } as any}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={8} className="text-secondary" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={8}
          strokeLinecap="round" strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedCounter value={score} className="text-4xl font-bold tabular-nums" />
        <span className="text-xs text-muted-foreground mt-0.5">/ 100</span>
      </div>
    </div>
  );
}

// ── Section wrapper ──────────────────────────────────────────────────

function Section({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <div className="report-section-in" style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

// ── Expandable card ──────────────────────────────────────────────────

function ExpandableCard({ children, expandedContent, className, onClick, defaultExpanded = true }: {
  children: React.ReactNode;
  expandedContent?: React.ReactNode;
  className?: string;
  onClick?: () => void;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <div
      className={cn('rounded-xl border border-border bg-card overflow-hidden transition-all cursor-pointer', className)}
      onClick={() => {
        if (onClick) {
          onClick();
        } else if (expandedContent) {
          setExpanded(!expanded);
        }
      }}
    >
      <div className="p-4">{children}</div>
      {expanded && expandedContent && (
        <div className="px-4 pb-4 pt-0 border-t border-border/50 mt-0">
          <div className="pt-3">{expandedContent}</div>
        </div>
      )}
      {expandedContent && (
        <div className="flex justify-center pb-2">
          {expanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
        </div>
      )}
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────

const CHAOS_SUGGESTIONS = [
  { icon: '😴', title: 'Speed Sleeping', detail: "Sleep twice as fast for 4 hours. It's simple math. You'll wake up with 4 extra hours of free productivity." },
  { icon: '🐢', title: 'Turtle Mail Courier', detail: "Tape your phone to a local turtle. When you feel the urge to check notifications, you'll have to hunt the turtle down first." },
  { icon: '🧊', title: 'Cryo-Card Locking', detail: "Freeze your credit cards in a solid block of ice. If you want to make an impulse purchase, you have to wait 3 hours for it to melt." },
  { icon: '🍜', title: 'Wet Noodle Motivation', detail: "Pay a friend to hide in your closet and gently slap a wet noodle against your arm every time you skip a habit." },
  { icon: '🖨️', title: 'Analog Screen Scrolling', detail: "Print out your entire Instagram or TikTok feed on A4 paper and scroll through it manually using your thumb. Save 100% battery." },
  { icon: '🥁', title: 'Boss Battle Marching Band', detail: "Hire a local high school marching band to play dramatic boss-level battle music behind you until you finish your tasks." },
  { icon: '🏷️', title: 'Semantics Rebranding', detail: "Rename all your uncompleted habits to 'Detox Challenges'. That way, if you didn't do them, you successfully completed a detox!" },
  { icon: '🎩', title: 'Monopoly Exchange Rate', detail: "Convert all your actual savings into Monopoly money. You'll instantly stop spending money on unnecessary items." },
  { icon: '💣', title: 'Extreme Accountability', detail: "Email your boss saying you will delete production if you don't finish your task by 5 PM. High stakes productivity." },
  { icon: '☕', title: 'Hard Mode Sleep Practice', detail: "Drink 4 double-shot espressos right before bed to practice falling asleep on extreme difficulty. True mastery." }
];

interface AnalyticsReportProps {
  onDismiss: () => void;
  isWeeklyWrapDay: boolean;
  isMonthlyWrapDay: boolean;
  onOpenDayDetails?: (date: string, source?: string) => void;
}

export function AnalyticsReport({ onDismiss, isWeeklyWrapDay, isMonthlyWrapDay, onOpenDayDetails }: AnalyticsReportProps) {
  const {
    privacyMode,
    reportSleepTarget,
    reportScreenTarget,
    reportHabitsTarget,
    reportAutopilotEnabled,
    reportSleepTargetCurrent,
    reportScreenTargetCurrent,
    reportHabitsTargetCurrent,
    reportSleepTargetPrevious,
    reportScreenTargetPrevious,
    reportHabitsTargetPrevious,
    lastAutopilotAdjustedWeek,
    setReportSleepTargetCurrent,
    setReportScreenTargetCurrent,
    setReportHabitsTargetCurrent,
    setReportSleepTargetPrevious,
    setReportScreenTargetPrevious,
    setReportHabitsTargetPrevious,
    setLastAutopilotAdjustedWeek,
  } = useUIStore();

  const bothDays = isWeeklyWrapDay && isMonthlyWrapDay;
  const [mode, setMode] = useState<'weekly' | 'monthly'>(isMonthlyWrapDay && !isWeeklyWrapDay ? 'monthly' : 'weekly');
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);

  const [gamePlanMode, setGamePlanMode] = useState<'constructive' | 'useless'>('constructive');
  const [chaosIndex, setChaosIndex] = useState(0);
  const [acceptedChallenges, setAcceptedChallenges] = useState<Record<number, boolean>>({});
  const [rerollAnim, setRerollAnim] = useState(false);
  const [confetti, setConfetti] = useState<{ id: number; x: number; y: number; color: string; dx: number; dy: number }[]>([]);

  const triggerConfetti = (e: React.MouseEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const newParticles = Array.from({ length: 30 }).map((_, i) => ({
      id: Date.now() + i,
      x: rect.left + rect.width / 2 + (Math.random() - 0.5) * 40,
      y: rect.top + rect.height / 2 + (Math.random() - 0.5) * 40,
      color: ['#ff007f', '#ff00ff', '#00ffff', '#00ff00', '#ffff00', '#ff7f00'][Math.floor(Math.random() * 6)],
      dx: (Math.random() - 0.5) * 200,
      dy: -Math.random() * 150 - 50
    }));
    setConfetti((prev) => [...prev, ...newParticles]);
    setTimeout(() => {
      setConfetti((prev) => prev.filter((p) => !newParticles.find((np) => np.id === p.id)));
    }, 1000);
  };

  const weeklyData = useWeeklyReport(weekOffset);
  const monthlyData = useMonthlyReport(monthOffset);
  const data: ReportData = mode === 'weekly' ? weeklyData : monthlyData;

  const { weeklyWrapKey } = checkWrapStatus();

  const sleepTarget = reportAutopilotEnabled
    ? (mode === 'weekly' && weekOffset === 0
        ? (lastAutopilotAdjustedWeek === weeklyWrapKey ? reportSleepTargetPrevious : reportSleepTargetCurrent)
        : reportSleepTarget)
    : reportSleepTarget;

  const screenTarget = reportAutopilotEnabled
    ? (mode === 'weekly' && weekOffset === 0
        ? (lastAutopilotAdjustedWeek === weeklyWrapKey ? reportScreenTargetPrevious : reportScreenTargetCurrent)
        : reportScreenTarget)
    : reportScreenTarget;

  const habitsTarget = reportAutopilotEnabled
    ? (mode === 'weekly' && weekOffset === 0
        ? (lastAutopilotAdjustedWeek === weeklyWrapKey ? reportHabitsTargetPrevious : reportHabitsTargetCurrent)
        : (reportHabitsTarget ?? 100))
    : (reportHabitsTarget ?? 100);

  useEffect(() => {
    if (
      reportAutopilotEnabled &&
      mode === 'weekly' &&
      weekOffset === 0 &&
      weeklyData &&
      !weeklyData.isLoading &&
      lastAutopilotAdjustedWeek !== weeklyWrapKey
    ) {
      // Save completed targets to Previous targets for consistency
      setReportSleepTargetPrevious(reportSleepTargetCurrent);
      setReportScreenTargetPrevious(reportScreenTargetCurrent);
      setReportHabitsTargetPrevious(reportHabitsTargetCurrent);

      // Calculate next targets
      const actualSleep = (weeklyData.avgSleepMinutes ?? (reportSleepTargetCurrent * 60)) / 60;
      const rawNextSleep = reportSleepTargetCurrent + (actualSleep - reportSleepTargetCurrent) * 0.5;
      const nextSleep = Math.min(reportSleepTarget, rawNextSleep);

      const actualScreen = (weeklyData.avgScreenSeconds ?? (reportScreenTargetCurrent * 3600)) / 3600;
      const rawNextScreen = reportScreenTargetCurrent + (actualScreen - reportScreenTargetCurrent) * 0.5;
      const nextScreen = Math.max(reportScreenTarget, rawNextScreen);

      const rawNextHabits = reportHabitsTargetCurrent + ((weeklyData.avgHabitsAdherence ?? reportHabitsTargetCurrent) - reportHabitsTargetCurrent) * 0.5;
      const nextHabits = Math.min(reportHabitsTarget, rawNextHabits);

      const updatedSleep = Math.round(nextSleep * 10) / 10;
      const updatedScreen = Math.round(nextScreen * 10) / 10;
      const updatedHabits = Math.round(nextHabits * 10) / 10;

      // Update store
      setReportSleepTargetCurrent(updatedSleep);
      setReportScreenTargetCurrent(updatedScreen);
      setReportHabitsTargetCurrent(updatedHabits);
      setLastAutopilotAdjustedWeek(weeklyWrapKey);
    }
  }, [
    mode,
    weekOffset,
    weeklyData,
    reportAutopilotEnabled,
    reportSleepTarget,
    reportScreenTarget,
    reportHabitsTarget,
    reportSleepTargetCurrent,
    reportScreenTargetCurrent,
    reportHabitsTargetCurrent,
    lastAutopilotAdjustedWeek,
    weeklyWrapKey,
    setReportSleepTargetCurrent,
    setReportScreenTargetCurrent,
    setReportHabitsTargetCurrent,
    setReportSleepTargetPrevious,
    setReportScreenTargetPrevious,
    setReportHabitsTargetPrevious,
    setLastAutopilotAdjustedWeek,
  ]);

  const offset = mode === 'weekly' ? weekOffset : monthOffset;
  const setOffset = mode === 'weekly' ? setWeekOffset : setMonthOffset;

  if (data.isLoading) {
    return <SectionLoader label={`Preparing your ${mode} wrap…`} />;
  }

  const sparkData = data.days.map((d, i) => ({
    i,
    day: format(new Date(`${d.date}T12:00:00`), 'EEE'),
    sleep: d.sleepMinutes ?? 0,
    screen: d.screenSeconds ? d.screenSeconds / 3600 : 0,
    tasks: d.tasksCompleted ?? 0,
    habits: d.habitsAdherencePct ?? 0,
  }));

  const scoreMessage =
    data.weekScore >= 90 ? 'Outstanding week! You\'re in the zone 🔥' :
    data.weekScore >= 75 ? 'Great week! Keep the momentum going 💪' :
    data.weekScore >= 60 ? 'Solid week with room to grow 📈' :
    data.weekScore >= 40 ? 'Decent effort — small tweaks make big differences 🌱' :
    'Tough week. Reset and come back stronger 💫';

  return (
    <div className="w-full max-w-4xl mx-auto pb-20 space-y-6 overflow-x-hidden">
      {/* ── Header ──────────────────────────────────────────────── */}
      <Section>
        <div className="rounded-2xl border border-border/70 bg-card p-6 sm:p-8 relative overflow-hidden shadow-sm">
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <button
                onClick={onDismiss}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <ArrowLeft size={14} />
                Regular analytics
              </button>
              {bothDays && (
                <div className="flex p-0.5 bg-secondary/50 rounded-lg">
                  {(['weekly', 'monthly'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setMode(m)}
                      className={cn(
                        'px-3 py-1 rounded-md text-xs font-medium transition-all capitalize cursor-pointer',
                        mode === m ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="text-primary" size={20} />
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {mode === 'weekly' ? 'Your Week in Review' : 'Your Month in Review'}
              </h1>
            </div>

            <div className="flex items-center gap-2 mt-2">
              <button onClick={() => setOffset(offset + 1)} className="p-1 rounded-lg hover:bg-secondary/50 transition-colors cursor-pointer">
                <ChevronLeft size={16} className="text-muted-foreground" />
              </button>
              <span className="text-sm text-muted-foreground font-medium">{data.periodLabel}</span>
              <button
                onClick={() => setOffset(Math.max(0, offset - 1))}
                disabled={offset === 0}
                className="p-1 rounded-lg hover:bg-secondary/50 transition-colors disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight size={16} className="text-muted-foreground" />
              </button>
            </div>
          </div>
        </div>
      </Section>

      {/* ── Section 1: Overview Metrics ─────────────────────────── */}
      {(() => {
        const hasPointsCard = new Date(data.periodStart) >= new Date('2026-07-01');
        const netCashFlow = data.totalIncome - data.totalExpense;
        return (
      <Section delay={100}>
        <div className={cn('grid grid-cols-2 gap-3', hasPointsCard ? 'lg:grid-cols-4' : 'sm:grid-cols-3')}>
          {/* Sleep */}
          <ExpandableCard expandedContent={
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={sparkData}>
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} stroke="currentColor" className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12, color: 'var(--color-foreground)' }}
                    itemStyle={{ color: 'var(--color-foreground)' }}
                    labelStyle={{ color: 'var(--color-muted-foreground)' }}
                  />
                  <Area type="monotone" dataKey="sleep" stroke="#818cf8" fill="#818cf8" fillOpacity={0.15} name="Sleep (min)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          }>
            <div className="flex items-center gap-2 mb-2">
              <Moon size={14} className="text-indigo-400" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Avg Sleep</span>
            </div>
            <div className={cn('text-xl font-bold tabular-nums', privacyMode && 'blur-sm')}>
              {data.avgSleepMinutes != null ? fmtMin(data.avgSleepMinutes) : '—'}
            </div>
            <span className="text-[10px] text-muted-foreground block mt-0.5">
              Target: {sleepTarget}h {reportAutopilotEnabled && " (Auto)"}
            </span>
            <div className="mt-1"><DeltaBadge delta={data.sleepDelta} /></div>
          </ExpandableCard>

          {/* Screen Time */}
          <ExpandableCard
            onClick={() => data.days.length > 0 && onOpenDayDetails?.(data.days[data.days.length - 1].date, 'Screen Time')}
            expandedContent={
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparkData}>
                    <XAxis dataKey="day" tick={{ fontSize: 10 }} stroke="currentColor" className="text-muted-foreground" />
                    <Tooltip
                      contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12, color: 'var(--color-foreground)' }}
                      itemStyle={{ color: 'var(--color-foreground)' }}
                      labelStyle={{ color: 'var(--color-muted-foreground)' }}
                    />
                    <Area type="monotone" dataKey="screen" stroke="#f472b6" fill="#f472b6" fillOpacity={0.15} name="Screen (hours)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            }
          >
            <div className="flex items-center gap-2 mb-2">
              <Monitor size={14} className="text-pink-400" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Avg Screen</span>
            </div>
            <div className={cn('text-xl font-bold tabular-nums', privacyMode && 'blur-sm')}>
              {data.avgScreenSeconds != null ? fmtSec(data.avgScreenSeconds) : '—'}
            </div>
            <span className="text-[10px] text-muted-foreground block mt-0.5">
              Limit: {screenTarget}h {reportAutopilotEnabled && " (Auto)"}
            </span>
            <div className="mt-1"><DeltaBadge delta={data.screenDelta} invert /></div>
          </ExpandableCard>

          {/* Tasks */}
          <ExpandableCard expandedContent={
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sparkData}>
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} stroke="currentColor" className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12, color: 'var(--color-foreground)' }}
                    itemStyle={{ color: 'var(--color-foreground)' }}
                    labelStyle={{ color: 'var(--color-muted-foreground)' }}
                  />
                  <Bar dataKey="tasks" fill="#34d399" radius={[4, 4, 0, 0]} name="Tasks" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          }>
            <div className="flex items-center gap-2 mb-2">
              <CheckSquare size={14} className="text-emerald-400" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Tasks Done</span>
            </div>
            <div className="text-xl font-bold tabular-nums">
              <AnimatedCounter value={data.totalTasksCompleted} />
            </div>
            <div className="mt-1"><DeltaBadge delta={data.tasksDelta} /></div>
          </ExpandableCard>

          {/* Habits */}
          <ExpandableCard expandedContent={
            <div className="h-32">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sparkData}>
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} stroke="currentColor" className="text-muted-foreground" />
                  <Tooltip
                    contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12, color: 'var(--color-foreground)' }}
                    itemStyle={{ color: 'var(--color-foreground)' }}
                    labelStyle={{ color: 'var(--color-muted-foreground)' }}
                  />
                  <Line type="monotone" dataKey="habits" stroke="#fb923c" strokeWidth={2} dot={{ r: 3 }} name="Habits %" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          }>
            <div className="flex items-center gap-2 mb-2">
              <Flame size={14} className="text-orange-400" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Habits</span>
            </div>
            <div className="text-xl font-bold tabular-nums">
              {data.avgHabitsAdherence != null ? <><AnimatedCounter value={data.avgHabitsAdherence} />%</> : '—'}
            </div>
            <span className="text-[10px] text-muted-foreground block mt-0.5">
              Target: {habitsTarget}% {reportAutopilotEnabled && " (Auto)"}
            </span>
            <div className="mt-1"><DeltaBadge delta={data.habitsDelta} /></div>
          </ExpandableCard>

          {/* Points */}
          {hasPointsCard && (
            <ExpandableCard onClick={() => {}}>
              <div className="flex items-center gap-2 mb-2">
                <Coins size={14} className="text-amber-400" />
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Points Delta</span>
              </div>
              <div className="text-xl font-bold tabular-nums">
                {data.pointsDelta >= 0 ? '+' : ''}{data.pointsDelta}
              </div>
              <span className="text-[10px] text-muted-foreground block mt-0.5">
                Earned: {data.pointsEarned} · Spent: {data.pointsSpent}
              </span>
            </ExpandableCard>
          )}

          {/* Total Spending */}
          <ExpandableCard onClick={() => data.days.length > 0 && onOpenDayDetails?.(data.days[data.days.length - 1].date, 'Total Spending')}>
            <div className="flex items-center gap-2 mb-2">
              <Wallet size={14} className="text-cyan-400" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Total Spending</span>
            </div>
            <div className={cn('text-xl font-bold tabular-nums text-red-400', privacyMode && 'blur-sm')}>
              <AnimatedCounter value={data.totalExpense} formatter={formatCurrency} prefix="-" />
            </div>
            <div className="mt-1"><DeltaBadge delta={data.financeDelta} /></div>
          </ExpandableCard>

          {/* Total Income */}
          <ExpandableCard onClick={() => data.days.length > 0 && onOpenDayDetails?.(data.days[data.days.length - 1].date, 'Total Income')}>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={14} className="text-green-400" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Total Income</span>
            </div>
            <div className={cn('text-xl font-bold tabular-nums text-green-400', privacyMode && 'blur-sm')}>
              <AnimatedCounter value={data.totalIncome} formatter={formatCurrency} prefix="+" />
            </div>
            <div className="text-xs text-muted-foreground mt-1.5">Received this period</div>
          </ExpandableCard>

          {/* Net Cash Flow (pairs grid cleanly when Points Delta is shown: 8 cards = 4x2 desktop / 2x4 mobile) */}
          {hasPointsCard && (
            <ExpandableCard onClick={() => data.days.length > 0 && onOpenDayDetails?.(data.days[data.days.length - 1].date)}>
              <div className="flex items-center gap-2 mb-2">
                <Wallet size={14} className={netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'} />
                <span className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Net Cash Flow</span>
              </div>
              <div className={cn('text-xl font-bold tabular-nums', netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400', privacyMode && 'blur-sm')}>
                <AnimatedCounter
                  value={Math.abs(netCashFlow)}
                  formatter={formatCurrency}
                  prefix={netCashFlow >= 0 ? '+' : '-'}
                />
              </div>
              <div className="text-xs text-muted-foreground mt-1.5">Income minus spending</div>
            </ExpandableCard>
          )}
        </div>
      </Section>
        );
      })()}

      {/* ── Section 2: Best & Worst Day ─────────────────────────── */}
      {/* Only shown as a symmetric pair; a lone card (ties / too little data) carries no contrast */}
      {data.bestDay && data.worstDay && data.worstDay.date !== data.bestDay.date && (
        <Section delay={200}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 [&>*]:h-full">
            {data.bestDay && (
              <div
                onClick={() => onOpenDayDetails?.(data.bestDay!.date)}
                className="rounded-xl border border-border/70 bg-card p-4 cursor-pointer hover:bg-muted/30 transition-colors shadow-sm"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Trophy size={16} className="text-emerald-500" />
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 uppercase tracking-wider font-semibold">Best Day</span>
                </div>
                <p className="text-lg font-bold">{format(new Date(`${data.bestDay.date}T12:00:00`), 'EEEE, MMM d')}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {data.bestDay.reasons.map((r, i) => (
                    <span key={i} className="text-xs bg-muted/50 text-foreground border border-border/50 px-2 py-0.5 rounded-md">{r}</span>
                  ))}
                </div>
              </div>
            )}
            {data.worstDay && (
              <div
                onClick={() => onOpenDayDetails?.(data.worstDay!.date)}
                className="rounded-xl border border-border/70 bg-card p-4 cursor-pointer hover:bg-muted/30 transition-colors shadow-sm"
              >
                <div className="flex items-center gap-2 mb-2">
                  <TrendingDown size={16} className="text-rose-500" />
                  <span className="text-xs text-rose-500 uppercase tracking-wider font-semibold">Toughest Day</span>
                </div>
                <p className="text-lg font-bold">{format(new Date(`${data.worstDay.date}T12:00:00`), 'EEEE, MMM d')}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {data.worstDay.reasons.map((r, i) => (
                    <span key={i} className="text-xs bg-muted/50 text-foreground border border-border/50 px-2 py-0.5 rounded-md">{r}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* ── Section 3: Outlier Spotlight ────────────────────────── */}
      {data.outliers.length > 0 && (
        <Section delay={300}>
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Sparkles size={14} className="text-amber-400" />
              Outlier Spotlight
            </h3>
            <div className="space-y-2">
              {data.outliers.map((o, i) => (
                <div
                  key={i}
                  className={cn(
                    'rounded-lg p-3 border-0 border-s-4 bg-secondary/20',
                    Math.abs(o.z) > 2 ? 'border-red-500' : 'border-amber-500'
                  )}
                >
                  <p className="text-sm font-medium">{o.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Average: {o.metric === 'Screen time' ? fmtSec(o.average) : o.metric === 'Sleep' ? fmtMin(o.average) : o.metric === 'Daily Spending' ? formatCurrency(o.average) : Math.round(o.average).toString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Section>
      )}

      {/* ── Section 4: Habits Deep Dive ────────────────────────── */}
      <Section delay={400}>
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Flame size={14} className="text-orange-400" />
            Habits by Day of Week
          </h3>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.habitsByDow}>
                <XAxis dataKey="dow" tick={{ fontSize: 11 }} stroke="currentColor" className="text-muted-foreground" />
                <YAxis width="auto" tick={{ fontSize: 10 }} domain={[0, 100]} stroke="currentColor" className="text-muted-foreground" />
                <Tooltip
                  cursor={false}
                  contentStyle={{ background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12, color: 'var(--color-foreground)' }}
                  itemStyle={{ color: 'var(--color-foreground)' }}
                  labelStyle={{ color: 'var(--color-muted-foreground)' }}
                  formatter={(v: any) => [`${v}%`, 'Adherence']}
                />
                <Bar dataKey="adherence" radius={[6, 6, 0, 0]}>
                  {data.habitsByDow.map((entry, i) => (
                    <Cell key={i} fill={entry.adherence >= 70 ? '#22c55e' : entry.adherence >= 50 ? '#f59e0b' : '#ef4444'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Section>

      {/* ── Section 5: Digital Footprint ────────────────────────── */}
      {data.topApps.length > 0 && (
        <Section delay={500}>
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Monitor size={14} className="text-pink-400" />
              Top Apps
            </h3>
            <div className="space-y-2">
              {data.topApps.slice(0, 5).map((app, i) => {
                const maxTime = data.topApps[0]?.total_time_seconds ?? 1;
                const pct = (app.total_time_seconds / maxTime) * 100;
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between text-sm mb-0.5">
                      <span className="font-medium truncate me-2">{app.app_name}</span>
                      <span className={cn('text-xs text-muted-foreground tabular-nums whitespace-nowrap', privacyMode && 'blur-sm')}>
                        {fmtSec(app.total_time_seconds)}
                      </span>
                    </div>
                    <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Section>
      )}

      {/* ── Section 6: Top Expense Categories ──────────────────── */}
      {data.topCategories.length > 0 && (
        <Section delay={550}>
          <div className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Wallet size={14} className="text-cyan-400" />
              Top Spending Categories
            </h3>
            <div className="space-y-2">
              {data.topCategories.slice(0, 5).map((cat, i) => {
                const maxAmt = data.topCategories[0]?.amount ?? 1;
                const pct = (cat.amount / maxAmt) * 100;
                return (
                  <div key={i}>
                    <div className="flex items-center justify-between text-sm mb-0.5">
                      <span className="font-medium capitalize">{cat.category.replace(/_/g, ' ')}</span>
                      <span className={cn('text-xs text-muted-foreground tabular-nums', privacyMode && 'blur-sm')}>
                        {cat.amount.toFixed(0)}
                      </span>
                    </div>
                    <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Section>
      )}

      {/* ── Section 7: Game Plan ────────────────────────────────── */}
      <Section delay={600}>
        <div className="rounded-xl border border-border/70 bg-card p-4 relative overflow-hidden shadow-sm">
          {/* Confetti particles */}
          {confetti.map((p) => (
            <div
              key={p.id}
              className="fixed pointer-events-none z-[200] w-2 h-2 rounded-full"
              style={{
                left: p.x,
                top: p.y,
                backgroundColor: p.color,
                '--dx': `${p.dx}px`,
                '--dy': `${p.dy}px`,
                animation: 'particle-fade 1s cubic-bezier(0.1, 0.8, 0.3, 1) forwards'
              } as React.CSSProperties}
            />
          ))}
          <style>{`
            @keyframes particle-fade {
              0% { transform: translate(0, 0) scale(1); opacity: 1; }
              100% { transform: translate(var(--dx), var(--dy)) scale(0.3); opacity: 0; }
            }
          `}</style>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Lightbulb size={14} className="text-primary animate-pulse" />
              Game Plan for Next {mode === 'weekly' ? 'Week' : 'Month'}
            </h3>
            
            {/* Toggle Switch */}
            <div className="flex bg-secondary/50 rounded-lg p-0.5 border border-border/50 self-start sm:self-auto">
              <button
                onClick={() => setGamePlanMode('constructive')}
                className={cn(
                  "px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer",
                  gamePlanMode === 'constructive' 
                    ? "bg-card text-foreground shadow-sm" 
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Constructive
              </button>
              <button
                onClick={() => setGamePlanMode('useless')}
                className={cn(
                  "px-2.5 py-1 text-[11px] font-semibold rounded-md transition-all cursor-pointer flex items-center gap-1",
                  gamePlanMode === 'useless' 
                    ? "bg-primary text-primary-foreground shadow-sm" 
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Useless Mode 🤪
              </button>
            </div>
          </div>

          {gamePlanMode === 'constructive' ? (
            <div className="space-y-2">
              {data.suggestions.length > 0 ? (
                data.suggestions.map((s, i) => (
                  <ExpandableCard
                    key={i}
                    defaultExpanded={false}
                    expandedContent={
                      <p className="text-xs text-muted-foreground leading-relaxed">{s.detail}</p>
                    }
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-lg flex-shrink-0">{s.icon}</span>
                      <p className="text-sm font-medium leading-snug">{s.title}</p>
                    </div>
                  </ExpandableCard>
                ))
              ) : (
                <p className="text-xs text-muted-foreground italic">No suggestions generated for this period.</p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-primary/30 bg-primary/5 p-5 flex flex-col items-center text-center relative overflow-hidden transition-all duration-300">
              <div className="text-4xl mb-2 animate-bounce">{CHAOS_SUGGESTIONS[chaosIndex].icon}</div>
              <h4 className="text-sm font-bold text-foreground mb-1">{CHAOS_SUGGESTIONS[chaosIndex].title}</h4>
              <p className="text-xs text-muted-foreground max-w-sm mb-4 leading-relaxed font-medium">
                {CHAOS_SUGGESTIONS[chaosIndex].detail}
              </p>
              
              <div className="flex gap-2.5">
                <button
                  onClick={(e) => {
                    triggerConfetti(e);
                    setAcceptedChallenges((prev) => ({ ...prev, [chaosIndex]: true }));
                  }}
                  disabled={acceptedChallenges[chaosIndex]}
                  className={cn(
                    "px-4 py-2 rounded-lg text-xs font-bold transition-all shadow-md flex items-center gap-1.5 cursor-pointer",
                    acceptedChallenges[chaosIndex]
                      ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-not-allowed"
                      : "bg-primary text-primary-foreground hover:bg-primary/90 animate-pulse"
                  )}
                >
                  {acceptedChallenges[chaosIndex] ? (
                    <>Accepted! 🏁</>
                  ) : (
                    <>Accept Challenge ⚡</>
                  )}
                </button>
                <button
                  onClick={() => {
                    setRerollAnim(true);
                    setTimeout(() => setRerollAnim(false), 600);
                    setChaosIndex((prev) => (prev + 1) % CHAOS_SUGGESTIONS.length);
                  }}
                  className="px-3 py-2 bg-secondary text-foreground hover:bg-secondary/80 rounded-lg text-xs font-semibold border border-border transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <span className={cn("inline-block", rerollAnim && "animate-spin")}>🎲</span> Reroll
                </button>
              </div>

              {acceptedChallenges[chaosIndex] && (
                <div className="text-[10px] text-emerald-400 mt-3 animate-pulse">
                  Warning: LifeOS is not responsible for wet noodle injuries or escapee turtles.
                </div>
              )}
            </div>
          )}
        </div>
      </Section>

      {/* ── Section 8: Week Score ───────────────────────────────── */}
      <Section delay={700}>
        <div className="rounded-2xl border border-border/70 bg-card p-6 text-center shadow-sm">
          <h3 className="text-sm font-semibold mb-4 text-muted-foreground uppercase tracking-wider">
            {mode === 'weekly' ? 'Week' : 'Month'} Score
          </h3>
          <div className="flex justify-center mb-4">
            <ScoreRing score={data.weekScore} />
          </div>
          {data.prevWeekScore > 0 && (
            <p className="text-xs text-muted-foreground mb-2">
              Previous: {data.prevWeekScore}/100
              <span className={cn('ms-1.5 font-semibold', data.weekScore >= data.prevWeekScore ? 'text-green-700 dark:text-green-500' : 'text-red-700 dark:text-red-400')}>
                ({data.weekScore >= data.prevWeekScore ? '+' : ''}{data.weekScore - data.prevWeekScore})
              </span>
            </p>
          )}
          <p className="text-sm text-muted-foreground mt-2">{scoreMessage}</p>
        </div>
      </Section>
    </div>
  );
}
