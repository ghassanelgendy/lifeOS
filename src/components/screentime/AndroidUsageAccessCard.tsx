import { useCallback, useEffect, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Smartphone } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../hooks/useAuth';
import { isAndroidNative } from '../../lib/androidAuth';
import { LifeOSAndroidBridge, type AndroidAutomationStatus } from '../../lib/androidNativeSession';
import { syncAndroidNativeBridge } from '../../lib/nativeBridge';
import { describeScreenTimeSync } from '../../lib/screenTimeSyncStatus';
import { useI18n } from '../../lib/i18n';

const BUTTON =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-m3-full px-6 text-m3-label-large disabled:opacity-40';
const FILLED = `${BUTTON} bg-m3-primary text-m3-on-primary`;
const OUTLINED = `${BUTTON} border border-m3-outline text-m3-primary`;

/**
 * Android (M3) Usage Access status card shown at the top of Screen Time: shows whether Android
 * UsageStats permission is granted, the last background sync status, and a Sync Now / Allow action.
 */
export function AndroidUsageAccessCard() {
  const { user } = useAuth();
  const { t, translateText } = useI18n();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AndroidAutomationStatus | null>(null);
  const [busy, setBusy] = useState<'sync' | 'allow' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const native = isAndroidNative();

  const refresh = useCallback(async () => {
    try {
      const next = await LifeOSAndroidBridge.getAutomationStatus();
      setStatus(next);
      setError(null);
    } catch {
      setError('Couldn’t read Android usage access status.');
    }
  }, []);

  useEffect(() => {
    if (!native) return;
    void refresh();
    const listener = CapacitorApp.addListener('resume', () => void refresh());
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [native, refresh]);

  if (!native) return null;

  const granted = status?.hasUsageStatsPermission ?? false;
  const syncLine = granted
    ? translateText(describeScreenTimeSync(status?.lastScreenTimeSync))
    : t('screentime.usagePrompt');

  const allow = async () => {
    setBusy('allow');
    setError(null);
    try {
      await LifeOSAndroidBridge.requestUsageStatsPermission();
      await refresh();
    } catch {
      setError('Couldn’t open Usage Access settings.');
    } finally {
      setBusy(null);
    }
  };

  const syncNow = async () => {
    setBusy('sync');
    setError(null);
    try {
      if (user?.id) await syncAndroidNativeBridge(user.id);
      await LifeOSAndroidBridge.triggerScreenTimeSyncNow();
      await refresh();
      void queryClient.invalidateQueries({ queryKey: ['screentime'] });
    } catch {
      setError('Screen time sync didn’t complete. Try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section
      aria-label="Android Usage Access"
      className="rounded-m3-medium border border-m3-outline-variant bg-m3-surface-container-low p-4 text-m3-on-surface space-y-3"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-m3-medium bg-m3-secondary-container text-m3-on-secondary-container">
          <Smartphone className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-m3-title-medium text-m3-on-surface">{t('screentime.androidCardTitle')}</h2>
            <span
              className={clsx(
                'rounded-m3-full px-2.5 py-0.5 text-m3-label-small',
                granted
                  ? 'bg-m3-primary-container text-m3-on-primary-container'
                  : 'bg-m3-surface-container-highest text-m3-on-surface-variant',
              )}
            >
              {granted ? t('common.connected') : t('common.accessNeeded')}
            </span>
          </div>
          <p role="status" className="mt-1 text-m3-body-medium text-m3-on-surface-variant">
            {syncLine}
          </p>
          {error && (
            <p role="alert" className="mt-1 text-m3-body-small text-m3-error">
              {error}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {granted ? (
          <button
            type="button"
            data-haptic="selection"
            onClick={() => void syncNow()}
            disabled={busy !== null}
            className={OUTLINED}
          >
            <RefreshCw className={clsx('size-4', busy === 'sync' && 'animate-spin')} aria-hidden />
            {busy === 'sync' ? t('common.syncing') : t('common.syncNow')}
          </button>
        ) : (
          <button
            type="button"
            data-haptic="selection"
            onClick={() => void allow()}
            disabled={busy !== null}
            className={FILLED}
          >
            {t('screentime.allowUsageAccess')}
          </button>
        )}
      </div>
    </section>
  );
}
