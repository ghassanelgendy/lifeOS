/**
 * Android APK only: Health Connect access, last sync time and "Sync now", shown on the Health and
 * Sleep screens (see routes/Health.android.tsx). The sync itself is native (HealthSync.kt).
 */
import { useCallback, useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { useQueryClient } from '@tanstack/react-query';
import { HeartPulse, RefreshCw } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../hooks/useAuth';
import { describeHealthSync, type HealthStatus, type HealthSyncStatus } from '../../lib/androidHealth/status';
import { isAndroidNative } from '../../lib/androidAuth';
import { LifeOSAndroidBridge } from '../../lib/androidNativeSession';
import { syncAndroidNativeBridge } from '../../lib/nativeBridge';

/** Newest sleep upload the cached sleep data already includes. */
export const SLEEP_SEEN_KEY = 'lifeos_android_health_sleep_seen';

// 48dp minimum touch height (DESIGN.md › Layout).
const BUTTON = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-m3-full px-6 text-m3-label-large disabled:opacity-40';
const FILLED = `${BUTTON} bg-m3-primary text-m3-on-primary`;
const OUTLINED = `${BUTTON} border border-m3-outline text-m3-primary`;

export function HealthConnectCard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<HealthStatus | null>(null);
  const [busy, setBusy] = useState<'sync' | 'allow' | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Android stopped showing the permission dialog: only its settings screen is left. */
  const [blocked, setBlocked] = useState(false);
  const native = isAndroidNative();

  /** Background syncs happen outside React Query, so refetch sleep once after new data lands. */
  const refetchSleepIfNew = useCallback(
    (last: HealthSyncStatus | null | undefined) => {
      const at = last?.sleepUpdatedAt;
      if (!at || at <= Number(window.localStorage.getItem(SLEEP_SEEN_KEY) ?? 0)) return;
      window.localStorage.setItem(SLEEP_SEEN_KEY, String(at));
      void queryClient.invalidateQueries({ queryKey: ['sleep'] });
    },
    [queryClient],
  );

  const refresh = useCallback(async () => {
    try {
      const next = await LifeOSAndroidBridge.getHealthStatus();
      setStatus(next);
      setError(null);
      refetchSleepIfNew(next.lastSync);
    } catch {
      setError('Couldn’t read the Health Connect status.');
    }
  }, [refetchSleepIfNew]);

  useEffect(() => {
    if (!native) return;
    void refresh();
    const listener = CapacitorApp.addListener('resume', () => void refresh());
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [native, refresh]);

  if (!native) return null;

  const run = async (kind: 'sync' | 'allow', action: () => Promise<void>, failure: string) => {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      setBusy(null);
    }
  };

  const syncNow = () =>
    run(
      'sync',
      async () => {
        if (user?.id) await syncAndroidNativeBridge(user.id);
        const lastSync = await LifeOSAndroidBridge.triggerHealthSyncNow();
        setStatus((s) => (s ? { ...s, lastSync } : s));
        refetchSleepIfNew(lastSync);
      },
      'The sync didn’t start. Try again.',
    );

  const allow = () =>
    run(
      'allow',
      async () => {
        const result = await LifeOSAndroidBridge.requestCapability({ capability: 'healthConnect' });
        setBlocked(result.granted === false && result.canAskAgain === false);
        await refresh();
      },
      'Couldn’t ask for access.',
    );

  const openSettings = () =>
    run('allow', () => LifeOSAndroidBridge.openSettingsScreen({ screen: 'health' }), 'Could not open Health Connect.');

  const install = () =>
    run('allow', () => LifeOSAndroidBridge.openHealthConnectStore(), 'Could not open the Play Store.');

  const available = status?.availability === 'available';
  const canSync = available && status.permission !== 'denied';
  const needsAccess = available && status.permission !== 'granted';
  const needsBackground = available && status.permission !== 'denied' && !status.backgroundAllowed;

  let note: string | null = null;
  if (status?.availability === 'unsupported') note = 'Health Connect needs Android 9 or newer.';
  else if (status?.availability === 'needs_install') note = 'Install or update Health Connect to sync this phone’s health data.';
  else if (needsAccess) {
    note = status.permission === 'partial'
      ? 'Some data types aren’t allowed, so they are not synced.'
      : 'Allow access to sync steps, sleep, weight and workouts.';
  } else if (needsBackground) {
    note = status.backgroundSupported
      ? 'Background access is off, so data syncs only when you tap Sync now.'
      : 'This phone’s Health Connect can’t sync in the background. Use Sync now.';
  }
  const showBackgroundButton = !needsAccess && needsBackground && status.backgroundSupported;
  const failed = status?.lastSync != null && !status.lastSync.ok;

  return (
    <section
      aria-label="Health Connect"
      className="rounded-m3-medium bg-m3-surface-container-low p-4 text-m3-on-surface"
    >
      <div className="flex items-center gap-3">
        <HeartPulse aria-hidden className="size-6 shrink-0 text-m3-on-surface-variant" />
        <div className="min-w-0 flex-1">
          <h2 className="text-m3-title-medium">Health Connect</h2>
          <p
            role="status"
            aria-live="polite"
            className={clsx('text-m3-body-small', failed ? 'text-m3-error' : 'text-m3-on-surface-variant')}
          >
            {busy === 'sync' ? 'Syncing…' : status ? describeHealthSync(status.lastSync) : 'Checking…'}
          </p>
        </div>
      </div>
      {note && <p className="pt-2 text-m3-body-medium text-m3-on-surface-variant">{note}</p>}
      {error && (
        <p role="alert" className="pt-2 text-m3-body-medium text-m3-error">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2 pt-3">
        {!status && error && (
          <button type="button" className={OUTLINED} onClick={() => void refresh()}>
            Retry
          </button>
        )}
        {status?.availability === 'needs_install' && (
          <button type="button" className={FILLED} disabled={busy != null} onClick={() => void install()}>
            Get Health Connect
          </button>
        )}
        {(needsAccess || showBackgroundButton) &&
          (blocked ? (
            <button type="button" className={OUTLINED} disabled={busy != null} onClick={() => void openSettings()}>
              Open Health Connect
            </button>
          ) : (
            <button
              type="button"
              className={canSync ? OUTLINED : FILLED}
              disabled={busy != null}
              onClick={() => void allow()}
            >
              {needsAccess ? 'Allow access' : 'Allow background sync'}
            </button>
          ))}
        {canSync && (
          <button type="button" className={FILLED} disabled={busy != null} onClick={() => void syncNow()}>
            <RefreshCw aria-hidden className={clsx('size-5', busy === 'sync' && 'animate-spin')} />
            Sync now
          </button>
        )}
      </div>
    </section>
  );
}
