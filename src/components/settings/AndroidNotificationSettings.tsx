/**
 * Settings › Notifications (APK only): permission, one row per notification channel, exact timing,
 * prayer reminders and a test. Android owns the per-channel switches; rows open its screen. Status
 * is read when the screen opens and when the app resumes.
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { AlarmClock, Bell, CheckSquare, ChevronRight, HeartPulse, Landmark, Moon, Repeat, type LucideIcon } from 'lucide-react';
import { usePrayerNotificationSettings } from '../../hooks/usePrayerHabits';
import {
  REMINDER_CHANNELS,
  ensureReminderChannels,
  exactAlarmsAllowed,
  type ReminderChannelId,
} from '../../lib/androidNotifications';
import { LifeOSAndroidBridge } from '../../lib/androidNativeSession';
import { sendTestNotification } from '../../lib/nativeBridge';

const ICONS: Record<ReminderChannelId, LucideIcon> = {
  tasks: CheckSquare,
  habits: Repeat,
  prayers: Moon,
  finance: Landmark,
  health: HeartPulse,
};

interface Status {
  allowed: boolean;
  exact: boolean;
  /** Channels the user turned off in Android settings. */
  blocked: string[];
}

async function readStatus(): Promise<Status> {
  await ensureReminderChannels();
  const [snapshot, exact, { channels }] = await Promise.all([
    LifeOSAndroidBridge.getPermissionSnapshot(),
    exactAlarmsAllowed(),
    // Android 7 has no channels.
    LocalNotifications.listChannels().catch(() => ({ channels: [] })),
  ]);
  return {
    allowed: snapshot.capabilities.notifications === 'granted',
    exact,
    blocked: channels.filter((c) => c.importance === 0).map((c) => c.id),
  };
}

const ROW = 'flex min-h-14 w-full items-center gap-4 px-4 py-2 text-start';
const BUTTON =
  'inline-flex min-h-12 shrink-0 items-center justify-center rounded-m3-full px-6 text-m3-label-large disabled:opacity-40';
const FILLED = `${BUTTON} bg-m3-primary text-m3-on-primary`;
const OUTLINED = `${BUTTON} border border-m3-outline text-m3-primary`;

function Label({ title, text }: { title: string; text: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block text-m3-body-large">{title}</span>
      <span className="block text-m3-body-medium text-m3-on-surface-variant">{text}</span>
    </span>
  );
}

export function AndroidNotificationSettings() {
  const prayer = usePrayerNotificationSettings();
  const [status, setStatus] = useState<Status | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setStatus(await readStatus());
      setUnavailable(false);
    } catch {
      setUnavailable(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const listener = CapacitorApp.addListener('resume', () => void refresh());
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [refresh]);

  const run = async (action: () => Promise<unknown>) => {
    setMessage(null);
    try {
      await action();
      await refresh();
    } catch {
      setMessage('That didn’t work. Try your phone’s Settings → Apps → lifeOS.');
    }
  };

  const allow = () =>
    run(async () => {
      const result = await LifeOSAndroidBridge.requestCapability({ capability: 'notifications' });
      // Android stops showing its dialog after repeated denials.
      if (result.granted === false && result.canAskAgain === false) {
        await LifeOSAndroidBridge.openSettingsScreen({ screen: 'notifications' });
      }
    });

  const test = () =>
    run(async () => {
      await sendTestNotification();
      setMessage('Test notification due in 5 seconds.');
    });

  const unread = unavailable ? 'Status unavailable' : 'Checking…';
  const allowed = status?.allowed ?? false;

  return (
    <section
      id="settings-notifications"
      aria-labelledby="settings-notifications-title"
      className="scroll-mt-20 overflow-hidden rounded-m3-medium bg-m3-surface-container-low text-m3-on-surface"
    >
      <h2 id="settings-notifications-title" className="px-4 pt-4 pb-2 text-m3-title-medium">
        Notifications
      </h2>

      <div className={ROW}>
        <Bell size={24} className="shrink-0 text-m3-on-surface-variant" aria-hidden />
        <Label
          title="Reminders"
          text={!status ? unread : allowed ? 'Allowed on this phone' : 'Off · notifications not allowed'}
        />
        {status && !allowed && (
          <button type="button" className={FILLED} onClick={() => void allow()}>
            Allow
          </button>
        )}
      </div>

      <h3 className="px-4 pt-3 text-m3-title-small text-m3-primary">Categories</h3>
      <ul aria-label="Notification categories">
        {REMINDER_CHANNELS.map((channel) => {
          const Icon = ICONS[channel.id];
          const state = !status ? unread : !allowed || status.blocked.includes(channel.id) ? 'Off' : 'On';
          return (
            <li key={channel.id}>
              <button
                type="button"
                className={`${ROW} active:bg-m3-on-surface/10`}
                onClick={() =>
                  void run(() =>
                    LifeOSAndroidBridge.openSettingsScreen({ screen: 'channel', channelId: channel.id }),
                  )
                }
              >
                <Icon size={24} className="shrink-0 text-m3-on-surface-variant" aria-hidden />
                <Label title={channel.name} text={`${state} · ${channel.description}`} />
                <ChevronRight size={24} className="shrink-0 rtl:rotate-180" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-m3-outline-variant">
        <div className={ROW}>
          <AlarmClock size={24} className="shrink-0 text-m3-on-surface-variant" aria-hidden />
          <Label
            title="On-time reminders"
            text={!status ? unread : status.exact ? 'On' : 'Off · reminders may arrive late'}
          />
          {status && !status.exact && (
            <button
              type="button"
              className={OUTLINED}
              onClick={() => void run(() => LocalNotifications.changeExactNotificationSetting())}
            >
              Turn on
            </button>
          )}
        </div>

        <div className={ROW}>
          <Moon size={24} className="shrink-0 text-m3-on-surface-variant" aria-hidden />
          <Label
            title="Prayer reminders"
            text={
              prayer.isLoading
                ? 'Checking…'
                : prayer.prayerHabitsCount === 0
                  ? 'Set up prayers in Habits first'
                  : prayer.allEnabled
                    ? 'On for all prayers'
                    : 'Choose prayers in Habits, or turn all on'
            }
          />
          {!prayer.isLoading &&
            (prayer.prayerHabitsCount === 0 ? (
              <Link to="/habits" className={OUTLINED}>
                Habits
              </Link>
            ) : (
              <button
                type="button"
                className={OUTLINED}
                disabled={prayer.isUpdating}
                onClick={() => prayer.setAllEnabled(!prayer.allEnabled)}
              >
                {prayer.allEnabled ? 'Turn off' : 'Turn on'}
              </button>
            ))}
        </div>
      </div>

      <p className="px-4 pt-2 text-m3-body-medium text-m3-on-surface-variant">
        Reminders are set for the next 7 days each time you open lifeOS.
      </p>
      {message && (
        <p role="status" className="px-4 pt-2 text-m3-body-medium">
          {message}
        </p>
      )}
      <div className="flex justify-end px-4 py-3">
        <button type="button" className={FILLED} disabled={!allowed} onClick={() => void test()}>
          Send test
        </button>
      </div>
    </section>
  );
}
