/**
 * Outcome of one native screen-time sync (written by ScreenTimeSync.java, read through the
 * LifeOSAndroidBridge plugin). Pure module so UI code and tests can use it without the plugin.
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

/** Human-readable last-sync line for the device sync UI. */
export function describeScreenTimeSync(status: ScreenTimeSyncStatus | null | undefined, now = Date.now()): string {
  if (!status || !status.at) return 'Not synced yet';
  const mins = Math.max(0, Math.round((now - status.at) / 60000));
  const ago =
    mins < 1
      ? 'just now'
      : mins < 60
        ? `${mins} min ago`
        : mins < 1440
          ? `${Math.round(mins / 60)} h ago`
          : `${Math.round(mins / 1440)} d ago`;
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
