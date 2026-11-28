import { describe, expect, it } from 'vitest';
import { describeScreenTimeSync, describeSmsSync } from './screenTimeSyncStatus';
import {
  detectActiveScreentimePlatforms,
  formatActivePlatformsLabel,
  platformLabelTracked,
  screentimeUiPlatform,
} from './screentimePlatform';

const NOW = 1_700_000_000_000;

describe('describeScreenTimeSync', () => {
  it('handles missing status', () => {
    expect(describeScreenTimeSync(null, NOW)).toBe('Not synced yet');
  });

  it('formats each outcome', () => {
    expect(describeScreenTimeSync({ at: NOW - 15_000, state: 'uploaded', ok: true, appsUploaded: 1 }, NOW))
      .toBe('Synced just now · 1 app updated');
    expect(describeScreenTimeSync({ at: NOW - 5 * 60_000, state: 'uploaded', ok: true, appsUploaded: 7 }, NOW))
      .toBe('Synced 5 min ago · 7 apps updated');
    expect(describeScreenTimeSync({ at: NOW - 2 * 3600_000, state: 'no_changes', ok: true, appsUploaded: 0 }, NOW))
      .toBe('Checked 2 h ago · up to date');
    expect(describeScreenTimeSync({ at: NOW - 60_000, state: 'no_permission', ok: false, appsUploaded: 0 }, NOW))
      .toBe('Last try 1 min ago · Usage Access not granted');
    expect(describeScreenTimeSync({ at: NOW - 60_000, state: 'signed_out', ok: false, appsUploaded: 0 }, NOW))
      .toBe('Last try 1 min ago · not signed in on this device');
    expect(describeScreenTimeSync({ at: NOW - 60_000, state: 'error', ok: false, appsUploaded: 0, message: 'HTTP 401' }, NOW))
      .toBe('Last try 1 min ago · failed (HTTP 401)');
  });
});

describe('describeSmsSync', () => {
  it('formats incoming, queued, and inbox sync outcomes', () => {
    expect(describeSmsSync(null, NOW)).toBe('Listening for incoming bank SMS');
    expect(describeSmsSync({ at: NOW - 20_000, state: 'synced', ok: true, syncedCount: 1, sender: 'CIB' }, NOW))
      .toBe('Synced just now · 1 bank SMS (CIB)');
    expect(describeSmsSync({ at: NOW - 2 * 60_000, state: 'queued', ok: true, syncedCount: 0 }, NOW))
      .toBe('Queued 2 min ago · will retry when online');
    expect(describeSmsSync({ at: NOW - 60_000, state: 'no_permission', ok: false, syncedCount: 0 }, NOW))
      .toBe('Last try 1 min ago · SMS permission not granted');
  });
});

describe('screentimePlatform Android support', () => {
  it('maps Android platform rows to a first-class UI bucket and label', () => {
    expect(screentimeUiPlatform('android')).toBe('android');
    expect(screentimeUiPlatform('Android 15')).toBe('android');
    expect(platformLabelTracked('android')).toBe('Android');
    expect(screentimeUiPlatform('ios')).toBe('ios');
    expect(platformLabelTracked('ios')).toBe('iOS');
  });

  it('auto-detects only platforms that actually have logs for the account', () => {
    expect(detectActiveScreentimePlatforms([], null, undefined)).toEqual([]);
    expect(
      detectActiveScreentimePlatforms([{ platform: 'android' }, { platform: 'Android 15' }])
    ).toEqual(['android']);
    expect(
      detectActiveScreentimePlatforms([{ platform: 'iPhone' }], [{ platform: 'ios' }])
    ).toEqual(['ios']);
    expect(
      detectActiveScreentimePlatforms(
        [{ platform: 'linux' }, { platform: 'Win32' }],
        [{ platform: 'android' }]
      )
    ).toEqual(['android', 'windows', 'linux']);
  });

  it('formats detected platform labels naturally', () => {
    expect(formatActivePlatformsLabel([])).toBe('Your devices');
    expect(formatActivePlatformsLabel(['android'])).toBe('Android');
    expect(formatActivePlatformsLabel(['ios'])).toBe('iOS');
    expect(formatActivePlatformsLabel(['android', 'windows'])).toBe('Android & Windows');
    expect(formatActivePlatformsLabel(['android', 'ios', 'windows'])).toBe('Android, iOS & Windows');
  });
});
