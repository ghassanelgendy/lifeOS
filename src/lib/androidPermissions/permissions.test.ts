import { beforeEach, describe, expect, it } from 'vitest';
import {
  allAvailableGranted,
  helpAfterRequest,
  markPermissionsOnboardingSeen,
  shouldShowPermissionsOnboarding,
  type PermissionSnapshot,
} from './permissions';

const sideload13 = { sdkInt: 33, installedFromStore: false };
const silentDenial = { granted: false, canAskAgain: false };

describe('helpAfterRequest', () => {
  it('flags the restricted-settings block for a sideloaded app on Android 13+', () => {
    expect(helpAfterRequest('sms', silentDenial, sideload13)).toBe('sms-restricted');
    expect(helpAfterRequest('sms', silentDenial, { sdkInt: 35, installedFromStore: false })).toBe('sms-restricted');
  });

  it('only points at App info on older Android or store installs', () => {
    expect(helpAfterRequest('sms', silentDenial, { sdkInt: 32, installedFromStore: false })).toBe('sms-settings');
    expect(helpAfterRequest('sms', silentDenial, { sdkInt: 35, installedFromStore: true })).toBe('sms-settings');
  });

  it('shows nothing after a grant, or while Android will still ask again', () => {
    expect(helpAfterRequest('sms', { granted: true, canAskAgain: false }, sideload13)).toBeNull();
    expect(helpAfterRequest('sms', { granted: false, canAskAgain: true }, sideload13)).toBeNull();
  });

  it('sends blocked notification and health requests to their settings', () => {
    expect(helpAfterRequest('notifications', silentDenial, sideload13)).toBe('notifications-settings');
    expect(helpAfterRequest('healthConnect', silentDenial, sideload13)).toBe('health-settings');
    expect(helpAfterRequest('notifications', { openedSettings: true }, sideload13)).toBeNull();
  });

  it('hints at restricted settings for usage access only where they can apply', () => {
    expect(helpAfterRequest('usageAccess', { openedSettings: true }, sideload13)).toBe('usage-restricted');
    expect(helpAfterRequest('usageAccess', { openedSettings: true }, { sdkInt: 31, installedFromStore: false })).toBeNull();
    expect(helpAfterRequest('battery', { openedSettings: true }, sideload13)).toBeNull();
  });
});

describe('allAvailableGranted', () => {
  const snapshot = (healthConnect: 'granted' | 'denied' | 'unavailable'): PermissionSnapshot => ({
    ...sideload13,
    capabilities: {
      notifications: 'granted',
      sms: 'granted',
      usageAccess: 'granted',
      healthConnect,
      battery: 'granted',
    },
  });

  it('ignores capabilities the device does not have', () => {
    expect(allAvailableGranted(snapshot('unavailable'))).toBe(true);
    expect(allAvailableGranted(snapshot('denied'))).toBe(false);
  });
});

describe('shouldShowPermissionsOnboarding', () => {
  beforeEach(() => window.localStorage.clear());

  it('shows once per user on Android', () => {
    const input = { isAndroid: true, demoMode: false, userId: 'user-once' };
    expect(shouldShowPermissionsOnboarding(input)).toBe(true);
    markPermissionsOnboardingSeen('user-once');
    expect(shouldShowPermissionsOnboarding(input)).toBe(false);
    expect(shouldShowPermissionsOnboarding({ ...input, userId: 'someone-else' })).toBe(true);
  });

  it('stays off on other platforms, in demo mode and signed out', () => {
    expect(shouldShowPermissionsOnboarding({ isAndroid: false, demoMode: false, userId: 'u' })).toBe(false);
    expect(shouldShowPermissionsOnboarding({ isAndroid: true, demoMode: true, userId: 'u' })).toBe(false);
    expect(shouldShowPermissionsOnboarding({ isAndroid: true, demoMode: false, userId: null })).toBe(false);
  });
});
