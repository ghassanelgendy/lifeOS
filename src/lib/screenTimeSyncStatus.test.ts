import { describe, expect, it } from 'vitest';
import { describeScreenTimeSync } from './screenTimeSyncStatus';

const NOW = 1_800_000_000_000;

describe('describeScreenTimeSync', () => {
  it('handles no sync yet', () => {
    expect(describeScreenTimeSync(null, NOW)).toBe('Not synced yet');
  });

  it('describes each outcome with a relative time', () => {
    expect(describeScreenTimeSync({ at: NOW - 10_000, state: 'uploaded', ok: true, appsUploaded: 1 }, NOW)).toBe(
      'Synced just now · 1 app updated'
    );
    expect(describeScreenTimeSync({ at: NOW - 5 * 60_000, state: 'uploaded', ok: true, appsUploaded: 7 }, NOW)).toBe(
      'Synced 5 min ago · 7 apps updated'
    );
    expect(describeScreenTimeSync({ at: NOW - 3 * 3_600_000, state: 'no_changes', ok: true, appsUploaded: 0 }, NOW)).toBe(
      'Checked 3 h ago · up to date'
    );
    expect(describeScreenTimeSync({ at: NOW - 2 * 86_400_000, state: 'signed_out', ok: false, appsUploaded: 0 }, NOW)).toBe(
      'Last try 2 d ago · not signed in on this device'
    );
    expect(describeScreenTimeSync({ at: NOW, state: 'no_permission', ok: false, appsUploaded: 0 }, NOW)).toBe(
      'Last try just now · Usage Access not granted'
    );
    expect(
      describeScreenTimeSync({ at: NOW, state: 'error', ok: false, appsUploaded: 0, httpStatus: 500, message: 'HTTP 500' }, NOW)
    ).toBe('Last try just now · failed (HTTP 500)');
  });
});
