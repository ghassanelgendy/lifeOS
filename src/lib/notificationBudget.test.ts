import { describe, expect, it } from 'vitest';
import { allocateBudget, REMINDER_FLOORS, reminderBudget } from './notificationBudget';

const group = (name: string, count: number, firstHour: number) =>
  Array.from({ length: count }, (_, i) => ({ name, at: new Date(2030, 0, 1, firstHour + i) }));
const count = (list: { name: string }[], name: string) => list.filter((n) => n.name === name).length;

describe('reminder budget', () => {
  it('gives every kind its floor before filling by time', () => {
    const chosen = allocateBudget(
      { tasks: group('tasks', 80, 0), habits: group('habits', 40, 500), prayers: group('prayers', 3, 900) },
      REMINDER_FLOORS,
      60,
    );
    expect(chosen).toHaveLength(60);
    expect(count(chosen, 'habits')).toBe(10);
    // An unused floor goes to the others.
    expect(count(chosen, 'prayers')).toBe(3);
    expect(count(chosen, 'tasks')).toBe(47);
  });

  it('shows more than 15 habit reminders when there is room', () => {
    expect(allocateBudget({ habits: group('habits', 35, 0) }, REMINDER_FLOORS, 60)).toHaveLength(35);
  });

  it('never exceeds the budget, also when snoozes take places', () => {
    const groups = { tasks: group('tasks', 20, 0), habits: group('habits', 20, 1), events: group('events', 20, 2) };
    expect(allocateBudget(groups, REMINDER_FLOORS, reminderBudget('ios', 50))).toHaveLength(10);
    expect(reminderBudget('ios', 0)).toBe(60);
    expect(reminderBudget('ios', 70)).toBe(0);
    expect(reminderBudget('android', 5)).toBe(95);
  });
});
