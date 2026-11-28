/**
 * Health Connect status as reported by the native side (HealthSync.kt / HealthSyncRules.kt through
 * `LifeOSAndroidBridge`). Pure module so UI code and tests can use it without the plugin.
 */
import { relativeAgo } from '../relativeAgo';

export type HealthAvailability = 'available' | 'needs_install' | 'unsupported';

export type HealthPermissionState = 'granted' | 'partial' | 'denied';

export type HealthSyncState =
  | 'uploaded'
  | 'no_changes'
  | 'no_permission'
  | 'pending_database'
  | 'unavailable'
  | 'signed_out'
  | 'error';

/** Data groups that sync independently: sleep, daily steps + weight, workouts. */
export type HealthGroup = 'sleep' | 'daily' | 'workouts';

export interface HealthSyncStatus {
  at: number;
  state: HealthSyncState;
  ok: boolean;
  /** Rows uploaded per group by this sync. */
  uploaded?: Record<HealthGroup, number>;
  /** Groups whose database table doesn't exist yet. */
  pending?: HealthGroup[];
  message?: string;
  /** When new sleep last reached the server. */
  sleepUpdatedAt?: number;
}

export interface HealthStatus {
  availability: HealthAvailability;
  permission: HealthPermissionState;
  backgroundAllowed: boolean;
  backgroundSupported: boolean;
  lastSync?: HealthSyncStatus | null;
}

const GROUP_NAMES: Record<HealthGroup, string> = {
  sleep: 'sleep',
  daily: 'steps and weight',
  workouts: 'workouts',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function uploadedSummary(uploaded: HealthSyncStatus['uploaded']): string {
  if (!uploaded) return '';
  return [
    uploaded.sleep > 0 && plural(uploaded.sleep, 'sleep segment', 'sleep segments'),
    uploaded.daily > 0 && `${plural(uploaded.daily, 'day', 'days')} of steps and weight`,
    uploaded.workouts > 0 && plural(uploaded.workouts, 'workout', 'workouts'),
  ]
    .filter(Boolean)
    .join(', ');
}

/** The last-sync line on the Health and Sleep screens. */
export function describeHealthSync(status: HealthSyncStatus | null | undefined, now = Date.now()): string {
  if (!status || !status.at) return 'Not synced yet';
  const ago = relativeAgo(status.at, now);
  const summary = uploadedSummary(status.uploaded);
  switch (status.state) {
    case 'uploaded':
      return `Synced ${ago}${summary ? ` · ${summary}` : ''}`;
    case 'no_changes':
      return `Checked ${ago} · up to date`;
    case 'pending_database': {
      const waiting = (status.pending ?? []).map((g) => GROUP_NAMES[g]).join(', ');
      return `Last sync ${ago}${summary ? ` · ${summary}` : ''} · waiting for a database update: ${waiting}`;
    }
    case 'no_permission':
      return `Last try ${ago} · access not allowed`;
    case 'unavailable':
      return `Last try ${ago} · Health Connect not available`;
    case 'signed_out':
      return `Last try ${ago} · not signed in on this device`;
    default:
      return `Last try ${ago} · failed${status.message ? ` (${status.message})` : ''}`;
  }
}
