import { addHours, format } from 'date-fns';

/** A due date and time moved forward. Both parts are the same local clock. */
export function postponeDue(due: Date, hours = 1): { due_date: string; due_time: string } {
  const next = addHours(due, hours);
  return { due_date: format(next, 'yyyy-MM-dd'), due_time: format(next, 'HH:mm') };
}
