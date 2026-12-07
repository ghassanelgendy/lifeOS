/**
 * Plan habits (gym, meals, fasting) for the server surfaces. The app decides which dates are due and
 * stores them; here they are only read. No imports, so it is also tested with the app's tests.
 */
export type PlanSource = 'gym' | 'meals' | 'fasting';

/** Must equal PLAN_NS in src/lib/planHabits.ts. */
export const PLAN_NS = 'b7f0d2a4-6c1e-4f8a-9d53-2e41c8a7b690';

export interface PlanDay {
  due?: boolean;
  time?: string;
  label?: string;
}

/** One row of the habit_plan_days database function. */
export interface PlanDaysRow {
  id: string;
  days: Record<string, PlanDay>;
  prefs: { gymLeadMin?: number; fastingEve?: boolean; fastingEveTime?: string };
}

export function planSourceFor(
  habitId: string,
  userId: string,
  uuidv5: (name: string, namespace: string) => string,
): PlanSource | null {
  return (['gym', 'meals', 'fasting'] as const).find((s) => uuidv5(`${userId}:${s}`, PLAN_NS) === habitId) ?? null;
}

function minutes(time: string | null | undefined): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(time ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function nextDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export interface PlanPush {
  kind: 'gym' | 'meals' | 'eve' | 'fast';
  /** The plan date the reminder is about. */
  date: string;
  minute: number;
}

/** The reminders of a plan habit that fall on `today`, with the local minute of each. */
export function planPushes(
  source: PlanSource,
  row: PlanDaysRow,
  notifyTime: string | null | undefined,
  today: string,
): PlanPush[] {
  const entry = row.days[today];
  if (source === 'meals') {
    return entry?.due ? [{ kind: 'meals', date: today, minute: minutes(notifyTime) ?? 21 * 60 }] : [];
  }
  const time = minutes(entry?.time);
  if (source === 'gym') {
    const lead = row.prefs.gymLeadMin ?? 30;
    // A lead that reaches into the day before is sent at midnight.
    return entry?.due && time !== null ? [{ kind: 'gym', date: today, minute: Math.max(0, time - lead) }] : [];
  }
  const out: PlanPush[] = [];
  const tomorrow = nextDate(today);
  if ((row.prefs.fastingEve ?? true) && !entry?.due && row.days[tomorrow]?.due) {
    out.push({ kind: 'eve', date: tomorrow, minute: minutes(row.prefs.fastingEveTime) ?? 20 * 60 });
  }
  if (entry?.due && time !== null) out.push({ kind: 'fast', date: today, minute: time });
  return out;
}
