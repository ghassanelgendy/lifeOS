import { describe, expect, it } from 'vitest';
import { describeHealthSync, type HealthSyncStatus } from './status';

const NOW = 1_800_000_000_000;
const status = (over: Partial<HealthSyncStatus>): HealthSyncStatus => ({
  at: NOW - 5 * 60_000,
  state: 'uploaded',
  ok: true,
  ...over,
});

describe('describeHealthSync', () => {
  it('says when nothing has synced', () => {
    expect(describeHealthSync(null, NOW)).toBe('Not synced yet');
  });

  it('lists what was uploaded', () => {
    expect(describeHealthSync(status({ uploaded: { sleep: 12, daily: 1, workouts: 0 } }), NOW)).toBe(
      'Synced 5 min ago · 12 sleep segments, 1 day of steps and weight',
    );
  });

  it('names the data still waiting for the database', () => {
    const text = describeHealthSync(
      status({ state: 'pending_database', ok: false, pending: ['daily', 'workouts'], uploaded: { sleep: 1, daily: 0, workouts: 0 } }),
      NOW,
    );
    expect(text).toBe('Last sync 5 min ago · 1 sleep segment · waiting for a database update: steps and weight, workouts');
  });

  it('reports failures with the reason', () => {
    expect(describeHealthSync(status({ state: 'error', ok: false, message: 'HTTP 500' }), NOW)).toBe(
      'Last try 5 min ago · failed (HTTP 500)',
    );
    expect(describeHealthSync(status({ state: 'no_changes' }), NOW)).toBe('Checked 5 min ago · up to date');
  });
});
