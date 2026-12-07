/**
 * iOS keeps at most 64 pending local notifications, so reminders are shared out: every kind first
 * gets its soonest few (its floor), then the places left go to whatever fires next.
 */
export const IOS_PENDING_LIMIT = 64;
/** Left free for snoozes asked for before the next re-sync. */
const IOS_SPARE = 4;
const ANDROID_BUDGET = 100;

export const REMINDER_FLOORS = { tasks: 12, habits: 10, health: 10, events: 6, prayers: 10 } as const;

/** How many reminders a re-sync may schedule next to `snoozes` pending ones it leaves alone. */
export function reminderBudget(platform: string, snoozes: number): number {
  const total = platform === 'ios' ? IOS_PENDING_LIMIT - IOS_SPARE : ANDROID_BUDGET;
  return Math.max(0, total - snoozes);
}

/** At most `max` items, soonest first, with each group's floor served before the rest. */
export function allocateBudget<T extends { at: Date }>(
  groups: Record<string, T[]>,
  floors: Record<string, number>,
  max: number,
): T[] {
  const bySoonest = (a: T, b: T) => a.at.getTime() - b.at.getTime();
  const reserved: T[] = [];
  const rest: T[] = [];
  for (const [name, items] of Object.entries(groups)) {
    const sorted = [...items].sort(bySoonest);
    const floor = floors[name] ?? 0;
    reserved.push(...sorted.slice(0, floor));
    rest.push(...sorted.slice(floor));
  }
  const chosen = reserved.sort(bySoonest).slice(0, max);
  chosen.push(...rest.sort(bySoonest).slice(0, max - chosen.length));
  return chosen.sort(bySoonest);
}
