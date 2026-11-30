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
import { ensureConsent } from '../../lib/consent';
import { LifeOSAndroidBridge } from '../../lib/androidNativeSession';
import { syncAndroidNativeBridge } from '../../lib/nativeBridge';

/** Newest sleep upload the cached sleep data already includes. */
export const SLEEP_SEEN_KEY = 'lifeos_android_health_sleep_seen';

const BUTTON =
  'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-m3-full px-3 text-xs font-medium leading-none whitespace-nowrap disabled:opacity-40 transition-colors';
const FILLED = `${BUTTON} bg-m3-primary text-m3-on-primary`;
const OUTLINED = `${BUTTON} border border-m3-outline/70 text-m3-primary`;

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
        if (!(await ensureConsent('healthConnect'))) return;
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
      className="rounded-xl border border-m3-outline-variant/70 bg-m3-surface-container-low px-3 py-2 text-m3-on-surface"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-m3-secondary-container text-m3-on-secondary-container">
          <HeartPulse aria-hidden className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[13px] font-semibold leading-tight text-m3-on-surface">Health Connect</h2>
          <p
            role="status"
            aria-live="polite"
            className={clsx(
              'mt-0.5 truncate text-[11px] leading-tight',
              failed ? 'text-m3-error' : 'text-m3-on-surface-variant',
            )}
          >
            {busy === 'sync' ? 'Syncing…' : status ? describeHealthSync(status.lastSync) : 'Checking…'}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {!status && error && (
            <button type="button" data-compact-pill className={OUTLINED} onClick={() => void refresh()}>
              Retry
            </button>
          )}
          {status?.availability === 'needs_install' && (
            <button
              type="button"
              data-compact-pill
              className={FILLED}
              disabled={busy != null}
              onClick={() => void install()}
            >
              Get Health Connect
            </button>
          )}
          {(needsAccess || showBackgroundButton) &&
            (blocked ? (
              <button
                type="button"
                data-compact-pill
                className={OUTLINED}
                disabled={busy != null}
                onClick={() => void openSettings()}
              >
                Open Health Connect
              </button>
            ) : (
              <button
                type="button"
                data-compact-pill
                className={canSync ? OUTLINED : FILLED}
                disabled={busy != null}
                onClick={() => void allow()}
              >
                {needsAccess ? 'Allow access' : 'Allow background sync'}
              </button>
            ))}
          {canSync && (
            <button
              type="button"
              data-compact-pill
              data-haptic="selection"
              className={FILLED}
              disabled={busy != null}
              onClick={() => void syncNow()}
            >
              <RefreshCw aria-hidden className={clsx('size-3.5', busy === 'sync' && 'animate-spin')} />
              Sync now
            </button>
          )}
        </div>
      </div>
      {note && <p className="mt-1.5 text-[11px] leading-snug text-m3-on-surface-variant">{note}</p>}
      {error && (
        <p role="alert" className="mt-1.5 text-[11px] leading-snug text-m3-error">
          {error}
        </p>
      )}
    </section>
  );
}
