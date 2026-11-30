import { useCallback, useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { BatteryCharging, Bell, Check, HeartPulse, MessageSquareText, Smartphone, type LucideIcon } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { isAndroidNative } from '../lib/androidAuth';
import { LifeOSAndroidBridge } from '../lib/androidNativeSession';
import {
  CAPABILITY_IDS,
  allAvailableGranted,
  helpAfterRequest,
  markPermissionsOnboardingSeen,
  type CapabilityHelp,
  type CapabilityId,
  type PermissionSnapshot,
  type SettingsScreen,
} from '../lib/androidPermissions/permissions';
import { ensureConsent } from '../lib/consent';

const ROWS: Record<CapabilityId, { title: string; description: string; icon: LucideIcon }> = {
  notifications: { title: 'Notifications', description: 'Reminders for tasks, habits, events and prayers.', icon: Bell },
  sms: { title: 'Bank SMS', description: 'Turns bank messages into transactions, read on this phone.', icon: MessageSquareText },
  usageAccess: { title: 'Usage access', description: 'Screen time per app. Turn on lifeOS in the list.', icon: Smartphone },
  healthConnect: { title: 'Health Connect', description: 'Steps, sleep, weight and workouts.', icon: HeartPulse },
  battery: { title: 'Unrestricted battery', description: 'Lets background sync run on time. In the list, pick lifeOS and turn off battery optimisation.', icon: BatteryCharging },
};

const HELP: Record<CapabilityHelp, { text: string; steps?: string[]; button: string; screen: SettingsScreen }> = {
  'sms-restricted': {
    text: 'Android blocks SMS access for apps installed outside the Play Store. This step can’t be automated, so you have to do it yourself:',
    steps: [
      'Tap Open App info.',
      'Tap ⋮ (top right) → Allow restricted settings, then confirm.',
      'Come back here and tap Allow.',
      'No ⋮ option? Open Permissions → SMS → Allow instead.',
    ],
    button: 'Open App info',
    screen: 'app',
  },
  'sms-settings': {
    text: 'Android won’t ask again. In App info, open Permissions → SMS → Allow, then come back.',
    button: 'Open App info',
    screen: 'app',
  },
  'notifications-settings': {
    text: 'Android won’t ask again. Turn notifications on in settings, then come back.',
    button: 'Open notification settings',
    screen: 'notifications',
  },
  'health-settings': {
    text: 'Health Connect didn’t grant access. Allow steps, sleep, weight and exercise there, then come back.',
    button: 'Open Health Connect',
    screen: 'health',
  },
  'usage-restricted': {
    text: 'If the switch was greyed out (“Restricted setting”), this step can’t be automated: open App info, tap ⋮ → Allow restricted settings, come back and tap Allow.',
    button: 'Open App info',
    screen: 'app',
  },
};

// 48dp minimum touch height (DESIGN.md › Layout).
const BUTTON = 'inline-flex min-h-12 items-center justify-center rounded-m3-full px-6 text-m3-label-large disabled:opacity-40';

export default function PermissionsOnboarding() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const fromSettings = (useLocation().state as { from?: string } | null)?.from === 'settings';
  const [snapshot, setSnapshot] = useState<PermissionSnapshot | null>(null);
  const [help, setHelp] = useState<Partial<Record<CapabilityId, CapabilityHelp>>>({});
  const [errors, setErrors] = useState<Partial<Record<CapabilityId, string>>>({});
  const [pending, setPending] = useState<CapabilityId | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const native = isAndroidNative();

  const refresh = useCallback(async () => {
    try {
      setSnapshot(await LifeOSAndroidBridge.getPermissionSnapshot());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  // Live state: on open, and every time the user comes back from a system screen.
  useEffect(() => {
    if (!native) return;
    void refresh();
    const listener = CapacitorApp.addListener('resume', () => void refresh());
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [native, refresh]);

  if (!native) return <Navigate to="/" replace />;

  const allow = async (id: CapabilityId) => {
    if (!snapshot) return;
    setPending(id);
    setErrors((e) => ({ ...e, [id]: undefined }));
    try {
      if ((id === 'sms' || id === 'usageAccess' || id === 'healthConnect') && !(await ensureConsent(id))) return;
      const result = await LifeOSAndroidBridge.requestCapability({ capability: id });
      setHelp((h) => ({ ...h, [id]: helpAfterRequest(id, result, snapshot) ?? undefined }));
      await refresh();
    } catch (e) {
      setErrors((prev) => ({ ...prev, [id]: e instanceof Error ? e.message : 'That didn’t work.' }));
    } finally {
      setPending(null);
    }
  };

  const openScreen = async (id: CapabilityId, screen: SettingsScreen) => {
    try {
      await LifeOSAndroidBridge.openSettingsScreen({ screen });
    } catch {
      setErrors((e) => ({ ...e, [id]: 'Could not open Settings. Open it from your phone’s Settings → Apps → lifeOS.' }));
    }
  };

  const finish = () => {
    if (user?.id) markPermissionsOnboardingSeen(user.id);
    if (fromSettings) navigate(-1);
    else navigate('/', { replace: true });
  };

  const done = fromSettings || (snapshot != null && allAvailableGranted(snapshot));

  return (
    <div
      className="flex h-dvh flex-col bg-m3-surface text-m3-on-surface"
      style={{ paddingTop: 'var(--safe-area-inset-top)' }}
    >
      <main className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <div className="mx-auto max-w-xl">
          <h1 className="pt-6 text-m3-headline-small">Set up your phone</h1>
          <p className="pt-2 pb-4 text-m3-body-medium text-m3-on-surface-variant">
            Everything here is optional. You can change it later in Settings.
          </p>

          {loadFailed && (
            <div role="alert" className="mb-3 flex flex-wrap items-center gap-3 rounded-m3-medium bg-m3-error-container p-4 text-m3-body-medium text-m3-on-error-container">
              <span className="flex-1">Couldn’t read the permission status.</span>
              <button type="button" className={`${BUTTON} bg-m3-error text-m3-on-error`} onClick={() => void refresh()}>
                Retry
              </button>
            </div>
          )}

          <ul className="space-y-2">
            {CAPABILITY_IDS.map((id) => {
              const { title, description, icon: Icon } = ROWS[id];
              const state = snapshot?.capabilities[id];
              const shown = state === 'denied' ? help[id] : undefined;
              const helpInfo = shown ? HELP[shown] : undefined;
              return (
                <li key={id} aria-label={title} className="rounded-m3-medium bg-m3-surface-container-low p-4">
                  <div className="flex min-h-14 items-center gap-3">
                    <Icon aria-hidden className="size-6 shrink-0 text-m3-on-surface-variant" />
                    <div className="min-w-0 flex-1">
                      <h2 className="text-m3-title-medium">{title}</h2>
                      <p className="text-m3-body-small text-m3-on-surface-variant">{description}</p>
                      {state === 'unavailable' && (
                        <p className="pt-1 text-m3-body-small text-m3-on-surface-variant">
                          {id === 'healthConnect' ? 'Needs Android 9 or newer.' : 'Not available on this phone.'}
                        </p>
                      )}
                      {id === 'healthConnect' && state === 'denied' && snapshot?.healthProvider === 'needs_install' && (
                        <p className="pt-1 text-m3-body-small text-m3-on-surface-variant">
                          Allow opens the Play Store: install or update Health Connect, then come back.
                        </p>
                      )}
                    </div>
                    {state === 'granted' ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-m3-label-large text-m3-primary">
                        <Check aria-hidden className="size-5" /> Allowed
                      </span>
                    ) : state === 'unavailable' ? null : (
                      <button
                        type="button"
                        aria-label={`Allow ${title}`}
                        disabled={!snapshot || pending != null}
                        onClick={() => void allow(id)}
                        className={`${BUTTON} shrink-0 bg-m3-primary text-m3-on-primary`}
                      >
                        Allow
                      </button>
                    )}
                  </div>
                  {helpInfo && (
                    <div role="status" className="mt-3 rounded-m3-small bg-m3-secondary-container p-3 text-m3-body-medium text-m3-on-secondary-container">
                      <p>{helpInfo.text}</p>
                      {helpInfo.steps && (
                        <ol className="list-decimal space-y-1 pt-2 ps-5">
                          {helpInfo.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      )}
                      <button
                        type="button"
                        onClick={() => void openScreen(id, helpInfo.screen)}
                        className={`${BUTTON} mt-3 border border-m3-outline`}
                      >
                        {helpInfo.button}
                      </button>
                    </div>
                  )}
                  {errors[id] && (
                    <p role="alert" className="pt-2 text-m3-body-small text-m3-error">
                      {errors[id]}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </main>

      <footer
        className="flex justify-end bg-m3-surface-container px-4 pt-3"
        style={{ paddingBottom: 'calc(var(--safe-area-inset-bottom) + 0.75rem)' }}
      >
        <button
          type="button"
          disabled={loading}
          onClick={finish}
          className={`${BUTTON} ${done ? 'bg-m3-primary text-m3-on-primary' : 'text-m3-primary'}`}
        >
          {done ? 'Done' : 'Skip for now'}
        </button>
      </footer>
    </div>
  );
}
