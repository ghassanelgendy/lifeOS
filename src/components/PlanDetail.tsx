import { format } from 'date-fns';
import { planEntry, type PlanHabitRow } from '../lib/planHabits';
import { useUIStore } from '../stores/useUIStore';
import { cn } from './ui/cn';

/** What the plan holds for a plan habit today: workout, meal count or fasting reason, and its time. */
export function PlanDetail({ habit }: { habit: PlanHabitRow }) {
  const privacy = useUIStore((s) => s.privacyMode);
  const entry = planEntry(habit, new Date());
  if (!entry?.due) return <span>Not planned today</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {entry.label && <span className={cn(privacy && 'blur-sm')}>{entry.label}</span>}
      {entry.time && <span className="tabular-nums">{format(new Date(`2000-01-01T${entry.time}`), 'h:mm a')}</span>}
    </span>
  );
}
