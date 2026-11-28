/**
 * Outcomes of native Android screen-time and bank SMS syncs (written by ScreenTimeSync.java
 * and SmsSync.java, read through the LifeOSAndroidBridge plugin). Pure module for UI & tests.
 */
export type ScreenTimeSyncState = 'uploaded' | 'no_changes' | 'no_permission' | 'signed_out' | 'error';

export interface ScreenTimeSyncStatus {
  at: number;
  state: ScreenTimeSyncState;
  ok: boolean;
  appsUploaded: number;
  httpStatus?: number;
  message?: string;
}

export type SmsSyncState = 'synced' | 'no_new' | 'queued' | 'no_permission' | 'signed_out' | 'error';

export interface SmsSyncStatus {
  at: number;
  state: SmsSyncState;
  ok: boolean;
  syncedCount: number;
  sender?: string;
  httpStatus?: number;
  message?: string;
  scanned?: number;
  matched?: number;
  skipped?: number;
  failed?: number;
}

function formatAgo(at: number, now: number): string {
  const mins = Math.max(0, Math.round((now - at) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  return `${Math.round(mins / 1440)} d ago`;
}

/** Human-readable last-sync line for the device sync UI. */
export function describeScreenTimeSync(status: ScreenTimeSyncStatus | null | undefined, now = Date.now()): string {
  if (!status || !status.at) return 'Not synced yet';
  const ago = formatAgo(status.at, now);
  switch (status.state) {
    case 'uploaded':
      return `Synced ${ago} · ${status.appsUploaded} app${status.appsUploaded === 1 ? '' : 's'} updated`;
    case 'no_changes':
      return `Checked ${ago} · up to date`;
    case 'no_permission':
      return `Last try ${ago} · Usage Access not granted`;
    case 'signed_out':
      return `Last try ${ago} · not signed in on this device`;
    default:
      return `Last try ${ago} · failed${status.message ? ` (${status.message})` : ''}`;
  }
}

/** Human-readable bank SMS sync line for the device sync UI. */
export function describeSmsSync(status: SmsSyncStatus | null | undefined, now = Date.now()): string {
  if (!status || !status.at) return 'Listening for incoming bank SMS';
  const ago = formatAgo(status.at, now);
  switch (status.state) {
    case 'synced':
      return `Synced ${ago} · ${status.syncedCount} bank SMS${status.sender ? ` (${status.sender})` : ''}`;
    case 'no_new':
      return status.message ? `${status.message} (${ago})` : `Checked ${ago} · no new bank SMS`;
    case 'queued':
      return `Queued ${ago} · will retry when online`;
    case 'no_permission':
      return `Last try ${ago} · SMS permission not granted`;
    case 'signed_out':
      return `Last try ${ago} · not signed in on this device`;
    default:
      return `Last try ${ago} · failed${status.message ? ` (${status.message})` : ''}`;
  }
}
