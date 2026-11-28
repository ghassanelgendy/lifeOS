/**
 * Settings › Android (APK only): permissions, wallpaper colours, background sync status and the app
 * version. Status is read when the screen opens and when the app resumes; nothing polls.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { clsx } from 'clsx';
import { ChevronRight, HeartPulse, Info, MessageSquareText, RefreshCw, Shield, Smartphone, type LucideIcon } from 'lucide-react';
import packageJson from '../../../package.json';
import { useAuth } from '../../hooks/useAuth';
import { LifeOSAndroidBridge, type AndroidAutomationStatus } from '../../lib/androidNativeSession';
import { syncAndroidNativeBridge } from '../../lib/nativeBridge';
import { describeScreenTimeSync } from '../../lib/screenTimeSyncStatus';
import { describeHealthSync, type HealthStatus } from '../../lib/androidHealth/status';
import { CAPABILITY_IDS, type PermissionSnapshot } from '../../lib/androidPermissions/permissions';
import { AndroidDynamicColorSetting } from './AndroidDynamicColorSetting';

interface Status {
  permissions: PermissionSnapshot | null;
  automation: AndroidAutomationStatus | null;
  health: HealthStatus | null;
  app: { version: string; build: string } | null;
}

const EMPTY: Status = { permissions: null, automation: null, health: null, app: null };

const valueOf = <T,>(result: PromiseSettledResult<T>): T | null =>
  result.status === 'fulfilled' ? result.value : null;

export function describePermissions(snapshot: PermissionSnapshot | null): string {
  if (!snapshot) return 'Notifications, bank SMS, usage access, Health Connect, battery';
  const states = CAPABILITY_IDS.map((id) => snapshot.capabilities[id]).filter((s) => s !== 'unavailable');
  return `${states.filter((s) => s === 'granted').length} of ${states.length} allowed`;
}

function SyncRow({ icon: Icon, title, text, failed }: { icon: LucideIcon; title: string; text: string; failed?: boolean }) {
  return (
    <li className="flex min-h-14 items-center gap-4 px-4 py-2">
      <Icon size={24} className="shrink-0 text-m3-on-surface-variant" aria-hidden />
      <div className="min-w-0">
        <p className="text-m3-body-large">{title}</p>
        <p className={clsx('text-m3-body-medium', failed ? 'text-m3-error' : 'text-m3-on-surface-variant')}>{text}</p>
      </div>
    </li>
  );
}

export function AndroidSettingsSection() {
  const { user } = useAuth();
  const [status, setStatus] = useState<Status>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    // Independent reads: one failing must not blank the others.
    const [permissions, automation, health, app] = await Promise.allSettled([
      Promise.resolve().then(() => LifeOSAndroidBridge.getPermissionSnapshot()),
      Promise.resolve().then(() => LifeOSAndroidBridge.getAutomationStatus()),
      Promise.resolve().then(() => LifeOSAndroidBridge.getHealthStatus()),
      Promise.resolve().then(() => CapacitorApp.getInfo()),
    ]);
    setStatus({
      permissions: valueOf(permissions),
      automation: valueOf(automation),
      health: valueOf(health),
      app: valueOf(app),
    });
    setLoaded(true);
  }, []);

  useEffect(() => {
    void refresh();
    const listener = CapacitorApp.addListener('resume', () => void refresh());
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [refresh]);

  const { permissions, automation, health, app } = status;
  const usageAllowed = automation?.hasUsageStatsPermission ?? false;
  const healthAllowed = health?.availability === 'available' && health.permission !== 'denied';

  const syncNow = async () => {
    setSyncing(true);
    setSyncError(null);
    try {
      if (user?.id) await syncAndroidNativeBridge(user.id);
      const runs: Promise<unknown>[] = [];
      if (usageAllowed) runs.push(LifeOSAndroidBridge.triggerScreenTimeSyncNow());
      if (healthAllowed) runs.push(LifeOSAndroidBridge.triggerHealthSyncNow());
      const results = await Promise.allSettled(runs);
      if (results.some((r) => r.status === 'rejected')) setSyncError('A sync didn’t start. Try again.');
      await refresh();
    } catch {
      setSyncError('The sync didn’t start. Try again.');
    } finally {
      setSyncing(false);
    }
  };

  const unread = loaded ? 'Status unavailable' : 'Checking…';

  const screenTimeText = !automation
    ? unread
    : usageAllowed
      ? describeScreenTimeSync(automation.lastScreenTimeSync)
      : 'Off · Usage access not allowed';

  const healthText = !health
    ? unread
    : health.availability === 'unsupported'
      ? 'Needs Android 9 or newer'
      : health.availability === 'needs_install'
        ? 'Install or update Health Connect'
        : health.permission === 'denied'
          ? 'Off · access not allowed'
          : `${describeHealthSync(health.lastSync)}${health.backgroundAllowed ? '' : ' · background access off'}`;

  const smsText = !automation
    ? unread
    : automation.hasSmsPermission
      ? 'On · imported when you open the app'
      : 'Off · SMS access not allowed';

  return (
    <section
      id="settings-android"
      aria-labelledby="settings-android-title"
      className="scroll-mt-20 overflow-hidden rounded-m3-medium bg-m3-surface-container-low text-m3-on-surface"
    >
      <h2 id="settings-android-title" className="px-4 pt-4 pb-2 text-m3-title-medium">
        Android
      </h2>

      <Link
        to="/permissions"
        state={{ from: 'settings' }}
        className="flex min-h-14 items-center gap-4 px-4 py-2 active:bg-m3-on-surface/10"
      >
        <Shield size={24} className="shrink-0 text-m3-on-surface-variant" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-m3-body-large">App permissions</span>
          <span className="block text-m3-body-medium text-m3-on-surface-variant">{describePermissions(permissions)}</span>
        </span>
        <ChevronRight size={24} className="shrink-0 rtl:rotate-180" aria-hidden />
      </Link>

      <div className="px-4 py-2">
        <AndroidDynamicColorSetting />
      </div>

      <div className="border-t border-m3-outline-variant">
        <h3 className="px-4 pt-3 text-m3-title-small text-m3-primary">Background sync</h3>
        <ul aria-label="Background sync status">
          <SyncRow
            icon={Smartphone}
            title="Screen time"
            text={screenTimeText}
            failed={usageAllowed && automation?.lastScreenTimeSync?.ok === false}
          />
          <SyncRow
            icon={HeartPulse}
            title="Health Connect"
            text={healthText}
            failed={healthAllowed && health?.lastSync?.ok === false}
          />
          <SyncRow icon={MessageSquareText} title="Bank SMS" text={smsText} />
        </ul>
        {syncError && (
          <p role="alert" className="px-4 text-m3-body-medium text-m3-error">
            {syncError}
          </p>
        )}
        <div className="flex justify-end px-4 pb-3">
          <button
            type="button"
            disabled={syncing || (!usageAllowed && !healthAllowed)}
            onClick={() => void syncNow()}
            className="inline-flex min-h-12 items-center gap-2 rounded-m3-full bg-m3-primary px-6 text-m3-label-large text-m3-on-primary disabled:opacity-40"
          >
            <RefreshCw size={18} className={clsx(syncing && 'animate-spin')} aria-hidden />
            {syncing ? 'Syncing…' : 'Sync now'}
          </button>
        </div>
      </div>

      <ul className="border-t border-m3-outline-variant">
        <SyncRow
          icon={Info}
          title="App version"
          text={`${app ? `${app.version} (build ${app.build}) · ` : ''}web bundle ${packageJson.version}`}
        />
      </ul>
    </section>
  );
}
