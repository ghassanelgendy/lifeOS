/**
 * Android permissions onboarding: the capability list's types and decisions. The native half is
 * Capabilities.java behind `LifeOSAndroidBridge` (see ../androidNativeSession.ts).
 */

import type { HealthAvailability } from '../androidHealth/status';

export type CapabilityId ='notifications' | 'sms' | 'usageAccess' | 'healthConnect' | 'battery';

export const CAPABILITY_IDS: readonly CapabilityId[] = [
  'notifications',
  'sms',
  'usageAccess',
  'healthConnect',
  'battery',
];

export type CapabilityState = 'granted' | 'denied' | 'unavailable';

export interface PermissionSnapshot {
  sdkInt: number;
  installedFromStore: boolean;
  capabilities: Record<CapabilityId, CapabilityState>;
  /** Whether Health Connect is on this phone (Android 9-13 install it from the Play Store). */
  healthProvider?: HealthAvailability;
}

export interface CapabilityRequestResult {
  /** Runtime permissions: outcome of the request. */
  granted?: boolean;
  /** Runtime permissions: false after a denial means Android won't show the dialog again. */
  canAskAgain?: boolean;
  /** A settings screen was opened; the state is re-read when the user comes back. */
  openedSettings?: boolean;
}

/** 'channel' is one notification channel's settings and needs `channelId`. */
export type SettingsScreen = 'app' | 'notifications' | 'health' | 'channel';

export type CapabilityHelp =
  | 'sms-restricted'
  | 'sms-settings'
  | 'notifications-settings'
  | 'health-settings'
  | 'usage-restricted';

/** Android 13 introduced "restricted settings" for apps installed outside a store. */
const RESTRICTED_SETTINGS_MIN_SDK = 33;

/** Which extra instructions a row needs after its "Allow" tap, if any. */
export function helpAfterRequest(
  id: CapabilityId,
  result: CapabilityRequestResult,
  device: Pick<PermissionSnapshot, 'sdkInt' | 'installedFromStore'>,
): CapabilityHelp | null {
  const restrictable = device.sdkInt >= RESTRICTED_SETTINGS_MIN_SDK && !device.installedFromStore;
  // Whether usage access is blocked isn't reported to apps, so the hint is phrased conditionally.
  if (id === 'usageAccess') return result.openedSettings && restrictable ? 'usage-restricted' : null;

  const blocked = result.granted === false && result.canAskAgain === false;
  if (!blocked) return null;
  if (id === 'sms') return restrictable ? 'sms-restricted' : 'sms-settings';
  if (id === 'notifications') return 'notifications-settings';
  if (id === 'healthConnect') return 'health-settings';
  return null;
}

/** True when nothing is left to allow on this device. */
export function allAvailableGranted(snapshot: PermissionSnapshot): boolean {
  return CAPABILITY_IDS.every((id) => snapshot.capabilities[id] !== 'denied');
}

const SEEN_PREFIX = 'lifeos_android_permissions_seen:';
// Fallback so a blocked localStorage can't bounce the user back to the screen forever.
const seenThisRun = new Set<string>();

export function hasSeenPermissionsOnboarding(userId: string): boolean {
  if (seenThisRun.has(userId)) return true;
  try {
    return window.localStorage.getItem(SEEN_PREFIX + userId) != null;
  } catch {
    return false;
  }
}

export function markPermissionsOnboardingSeen(userId: string): void {
  seenThisRun.add(userId);
  try {
    window.localStorage.setItem(SEEN_PREFIX + userId, '1');
  } catch {
    // remembered for this run only
  }
}

/** First sign-in on the Android app (never in demo builds, whose screenshots need the real screens). */
export function shouldShowPermissionsOnboarding(input: {
  isAndroid: boolean;
  demoMode: boolean;
  userId: string | null | undefined;
}): boolean {
  if (!input.isAndroid || input.demoMode || !input.userId) return false;
  return !hasSeenPermissionsOnboarding(input.userId);
}
