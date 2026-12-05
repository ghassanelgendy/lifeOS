import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { postponeDue } from './postponeDue';

describe('postponing a task', () => {
  beforeAll(() => void vi.stubEnv('TZ', 'Africa/Cairo'));
  afterAll(() => void vi.unstubAllEnvs());

  it('keeps the local date just after midnight, when UTC is still on the day before', () => {
    const due = new Date(2026, 11, 4, 23, 30);
    expect(due.getTimezoneOffset()).toBe(-120);
    expect(postponeDue(due)).toEqual({ due_date: '2026-12-05', due_time: '00:30' });
  });
});
