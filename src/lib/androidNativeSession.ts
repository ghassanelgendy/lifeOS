import { registerPlugin } from '@capacitor/core';

/**
 * Android APK: shares the user's Supabase session with native background work (screen time,
 * bank SMS, Health Connect) — see android/app/src/main/java/com/ghassanelgendy/lifeos/NativeSession.java.
 *
 * How: on Android, supabase-js uses `createNativeAuthStorage` as its auth storage, so the session
 * it writes (including every rotated refresh token) lives in the plugin's Keystore-encrypted
 * store instead of WebView localStorage. Native workers read that same entry, refresh the access
 * token themselves when it is near expiry and write the rotated session back. supabase-js re-reads
 * storage before each use, so the WebView never replays a refresh token that native already spent
 * (GoTrue would treat that as token reuse and revoke the session).
 *
 * `configure` hands over the backend URL, anon key and storage key after sign-in; SIGNED_OUT calls
 * `clearSession`, which wipes the session and cancels background work.
 */

import type { ScreenTimeSyncStatus } from './screenTimeSyncStatus';
import type { PendingSms } from './androidSms/ingest';
import type { HealthStatus, HealthSyncStatus } from './androidHealth/status';
import type {
  CapabilityId,
  CapabilityRequestResult,
  PermissionSnapshot,
  SettingsScreen,
} from './androidPermissions/permissions';

export type { ScreenTimeSyncState, ScreenTimeSyncStatus } from './screenTimeSyncStatus';

export interface NativeBridgeConfig {
  userId: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  storageKey: string;
}

export interface AndroidAutomationStatus {
  isAndroid: boolean;
  hasSmsPermission: boolean;
  hasUsageStatsPermission: boolean;
  isConfigured: boolean;
  configuredUserId?: string | null;
  lastScreenTimeSync?: ScreenTimeSyncStatus | null;
}

export interface NativeAuthStorageBridge {
  storageGetItem(options: { key: string }): Promise<{ value: string | null }>;
  storageSetItem(options: { key: string; value: string }): Promise<void>;
  storageRemoveItem(options: { key: string }): Promise<void>;
}

export interface AndroidLockscreenReminder {
  id: number;
  entity: 'task' | 'habit' | 'prayer';
  entityId: string;
  habitId?: string;
  date?: string;
  title: string;
  body: string;
  channelId: 'tasks' | 'habits' | 'prayers';
  triggerAtMs: number;
  route: string;
}

export interface AndroidCompletedLockscreenAction {
  entity: 'task' | 'habit' | 'prayer';
  action: 'done' | 'skip';
  id: string;
  date?: string;
}

export interface BackfillSmsChunkOptions {
  sinceMillis: number;
  cursorDate?: number;
  cursorId?: number;
  maxScan?: number;
  maxCandidates?: number;
  includeTotal?: boolean;
}

export interface BackfillSmsChunkResult {
  scanned: number;
  candidates: number;
  queued: number;
  totalInRange?: number;
  nextCursorDate: number;
  nextCursorId: number;
  hasMore: boolean;
}

export interface LifeOSAndroidBridgePluginType extends NativeAuthStorageBridge {
  configure(options: NativeBridgeConfig): Promise<{ configured: boolean; userId: string }>;
  clearSession(): Promise<void>;
  getAutomationStatus(): Promise<AndroidAutomationStatus>;
  requestUsageStatsPermission(): Promise<{ granted?: boolean; openedSettings?: boolean }>;
  /** Runs one sync and resolves with its outcome. */
  triggerScreenTimeSyncNow(): Promise<{ triggered: boolean } & Partial<ScreenTimeSyncStatus>>;
  requestPermissions?(options: { permissions: string[] }): Promise<{ sms?: string }>;
  /** Bank SMS captured on the device and not yet processed, oldest first. */
  getPendingSms(options: { limit: number }): Promise<{ messages: PendingSms[] }>;
  /** Removes processed messages from the device queue. */
  ackSms(options: { ids: string[] }): Promise<void>;
  /** Queues likely bank messages from the last `days` days (or 0 = All time) of the inbox (needs READ_SMS). */
  backfillSms(options: { days: number }): Promise<{ scanned: number; queued: number }>;
  /** Cursor-paginated inbox backfill for full historical sync with progress. Missing in older APKs. */
  backfillSmsChunk?(options: BackfillSmsChunkOptions): Promise<BackfillSmsChunkResult>;
  addListener(event: 'smsPending', listener: () => void): Promise<{ remove: () => Promise<void> }>;
  addListener(
    event: 'mediaAction',
    listener: (data: { action: 'play' | 'pause' | 'next' | 'previous' | 'stop' }) => void,
  ): Promise<{ remove: () => Promise<void> }>;
  /** Shows or updates the media notification and keeps playback alive in the background. */
  updateMediaPlayback(options: { title: string; artist: string; playing: boolean; artworkBase64?: string }): Promise<void>;
  stopMediaPlayback(): Promise<void>;
  /** Live granted state for the permissions screen. */
  getPermissionSnapshot(): Promise<PermissionSnapshot>;
  /** Shows the system dialog, or opens the matching settings screen. */
  requestCapability(options: { capability: CapabilityId }): Promise<CapabilityRequestResult>;
  openSettingsScreen(options: { screen: SettingsScreen; channelId?: string }): Promise<void>;
  /** Material You wallpaper palettes (see src/lib/m3/dynamicColor.ts); null below Android 12. */
  getSystemPalettes(): Promise<{ palettes: unknown }>;
  /** Scales all WebView text; 100 is the phone's own font size. */
  setTextZoom(options: { percent: number }): Promise<void>;
  /** The system "Touch feedback" setting (see src/lib/haptics.ts). */
  getHapticSettings(): Promise<{ enabled: boolean }>;
  /** Health Connect availability, access and last sync. */
  getHealthStatus(): Promise<HealthStatus>;
  /** Runs one Health Connect sync and resolves with its outcome. */
  triggerHealthSyncNow(): Promise<HealthSyncStatus>;
  /** Play Store listing, for phones without (an up to date) Health Connect. */
  openHealthConnectStore(): Promise<void>;
  /** Android's own category per installed package; stays on the device. Missing in older APKs. */
  getAppCategories(options: { packages: string[] }): Promise<{ categories: Record<string, string> }>;
  /** Schedules task, habit, and prayer reminders natively with PendingIntent.getBroadcast lockscreen buttons. */
  syncLockscreenReminders?(options: {
    reminders: AndroidLockscreenReminder[];
    labels: { done: string; skip: string; postpone: string; snooze5: string };
    privacyPrivate: boolean;
  }): Promise<{ scheduled: number }>;
  clearLockscreenReminders?(): Promise<void>;
  drainCompletedLockscreenActions?(): Promise<{ actions: AndroidCompletedLockscreenAction[] }>;
}

export const LifeOSAndroidBridge = registerPlugin<LifeOSAndroidBridgePluginType>('LifeOSAndroidBridge');

/** Native-backed auth storage only in the android Vite mode, on a real Android device, outside demo mode. */
export function shouldUseNativeAuthStorage(mode: string | undefined, platform: string, demoMode: boolean): boolean {
  return mode === 'android' && platform === 'android' && !demoMode;
}

/** Same key supabase-js derives by default (`sb-<project ref>-auth-token`). */
export function defaultAuthStorageKey(supabaseUrl: string): string {
  return `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
}

/**
 * supabase-js `auth.storage` backed by the native plugin. Falls back to `fallback` (localStorage)
 * if the bridge fails, and migrates a session that pre-T-011 APKs left in localStorage.
 */
export function createNativeAuthStorage(bridge: NativeAuthStorageBridge, fallback?: Storage) {
  return {
    async getItem(key: string): Promise<string | null> {
      try {
        const { value } = await bridge.storageGetItem({ key });
        if (value != null) return value;
      } catch {
        return fallback?.getItem(key) ?? null;
      }
      const legacy = fallback?.getItem(key) ?? null;
      if (legacy != null) {
        try {
          await bridge.storageSetItem({ key, value: legacy });
          fallback?.removeItem(key);
        } catch {
          // keep it in localStorage; next read tries again
        }
      }
      return legacy;
    },
    async setItem(key: string, value: string): Promise<void> {
      try {
        await bridge.storageSetItem({ key, value });
        fallback?.removeItem(key);
      } catch {
        fallback?.setItem(key, value);
      }
    },
    async removeItem(key: string): Promise<void> {
      try {
        await bridge.storageRemoveItem({ key });
      } catch {
        // fall through: still clear the fallback copy
      }
      fallback?.removeItem(key);
    },
  };
}

/** Validated config for `configure`, or null if the build has no usable backend config. */
export function buildNativeBridgeConfig(input: {
  userId?: string | null;
  supabaseUrl?: string | null;
  supabaseAnonKey?: string | null;
}): NativeBridgeConfig | null {
  const userId = (input.userId ?? '').trim();
  const supabaseUrl = (input.supabaseUrl ?? '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (input.supabaseAnonKey ?? '').trim();
  if (!userId || !supabaseAnonKey || !/^https:\/\/[^/]+$/.test(supabaseUrl)) return null;
  return { userId, supabaseUrl, supabaseAnonKey, storageKey: defaultAuthStorageKey(supabaseUrl) };
}

interface AuthEventSource {
  onAuthStateChange(cb: (event: string, session: unknown) => void): unknown;
}

/** Sign-out (explicit, or a dead refresh token) wipes the native session and stops background work. */
export function installNativeSignOutSync(auth: AuthEventSource, bridge: Pick<LifeOSAndroidBridgePluginType, 'clearSession'>) {
  auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') void bridge.clearSession().catch(() => undefined);
  });
}
