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
  'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-m3-full px-3 text-xs font-medium leading-none whitespace-nowrap disabled:opacity-40 transition-colors';
const FILLED = `${BUTTON} bg-m3-primary text-m3-on-primary`;
const OUTLINED = `${BUTTON} border border-m3-outline/70 text-m3-primary`;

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
      className="rounded-xl border border-m3-outline-variant/70 bg-m3-surface-container-low px-3 py-2 text-m3-on-surface"
    >
      <div className="flex items-center gap-2.5">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-m3-secondary-container text-m3-on-secondary-container">
          <Smartphone className="size-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-[13px] font-semibold leading-tight text-m3-on-surface">
              {t('screentime.androidCardTitle')}
            </h2>
            <span
              className={clsx(
                'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none',
                granted
                  ? 'bg-m3-primary-container text-m3-on-primary-container'
                  : 'bg-m3-surface-container-highest text-m3-on-surface-variant',
              )}
            >
              {granted ? t('common.connected') : t('common.accessNeeded')}
            </span>
          </div>
          <p role="status" className="mt-0.5 truncate text-[11px] leading-tight text-m3-on-surface-variant">
            {syncLine}
          </p>
        </div>

        {granted ? (
          <button
            type="button"
            data-compact-pill
            data-haptic="selection"
            onClick={() => void syncNow()}
            disabled={busy !== null}
            className={OUTLINED}
          >
            <RefreshCw className={clsx('size-3.5', busy === 'sync' && 'animate-spin')} aria-hidden />
            {busy === 'sync' ? t('common.syncing') : t('common.syncNow')}
          </button>
        ) : (
          <button
            type="button"
            data-compact-pill
            data-haptic="selection"
            onClick={() => void allow()}
            disabled={busy !== null}
            className={FILLED}
          >
            {t('screentime.allowUsageAccess')}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-1.5 text-[11px] leading-snug text-m3-error">
          {error}
        </p>
      )}
    </section>
  );
}
