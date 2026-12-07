/**
 * What the user pressed on a gym, meals or fasting reminder. The press is only recorded here; the
 * running app applies it with its normal hooks once the user and the data are there. This covers a
 * press that started the app, and one made offline.
 */
import type { PlanSource } from './planHabits';

export interface PlanAction {
  userId: string;
  action: 'done' | 'skip';
  source: PlanSource;
  habitId: string;
  date: string;
  at: number;
}

const KEY = 'lifeos_plan_actions';
export const PLAN_ACTION = 'lifeos:planAction';
const EXPIRY_MS = 3 * 86_400_000;

function read(): PlanAction[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]') as PlanAction[];
    return list.filter((a) => Date.now() - a.at < EXPIRY_MS);
  } catch {
    return [];
  }
}

function write(list: PlanAction[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage unavailable.
  }
}

const sameAction = (a: PlanAction, b: PlanAction) =>
  a.userId === b.userId && a.habitId === b.habitId && a.date === b.date && a.action === b.action;

export function enqueuePlanAction(action: PlanAction): void {
  write([...read().filter((a) => !sameAction(a, action)), action]);
  window.dispatchEvent(new Event(PLAN_ACTION));
}

export const pendingPlanActions = (userId: string) => read().filter((a) => a.userId === userId);

export function removePlanAction(action: PlanAction): void {
  write(read().filter((a) => !sameAction(a, action)));
}
