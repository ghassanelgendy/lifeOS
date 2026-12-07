import { useMemo } from 'react';
import { format } from 'date-fns';
import { planCalendarItems } from '../lib/planCalendar';
import { planSourceOf } from '../lib/planHabits';
import { useUIStore } from '../stores/useUIStore';
import { useHabits } from './useHabits';
import { usePlanLogs } from './usePlanHabits';

/** Plan habits between two dates, as read-only calendar items. */
export function usePlanCalendar(from: Date, to: Date) {
  const { data: habits } = useHabits();
  const privacy = useUIStore((s) => s.privacyMode);
  const language = useUIStore((s) => s.language);
  const hasPlan = (habits ?? []).some((h) => planSourceOf(h));
  const start = format(from, 'yyyy-MM-dd');
  const end = format(to, 'yyyy-MM-dd');
  const { data: logs } = usePlanLogs(start, end, hasPlan);
  return useMemo(
    () => planCalendarItems(habits ?? [], logs ?? [], new Date(`${start}T00:00:00`), new Date(`${end}T00:00:00`), { lang: language, privacy }),
    [habits, logs, start, end, language, privacy],
  );
}
