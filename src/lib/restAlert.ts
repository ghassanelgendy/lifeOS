/** The alert for the end of a rest between sets, delivered even when the app is in the background. */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { snoozedExtra, withAndroidOptions } from './androidNotifications';
import { remindersOff } from './reminderSwitch';
import { reminderText } from './reminderText';

const REST_ID = 2_000_000_001;

export async function cancelRestAlert(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await LocalNotifications.cancel({ notifications: [{ id: REST_ID }] }).catch(() => undefined);
}

/** Never asks for permission: without it, or with reminders off, the on-screen timer is all there is. */
export async function scheduleRestAlert(at: Date, exercise: string): Promise<void> {
  if (!Capacitor.isNativePlatform() || remindersOff()) return;
  try {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    await LocalNotifications.schedule({
      notifications: await withAndroidOptions([{
        id: REST_ID,
        title: reminderText('restTitle'),
        body: reminderText('restBody', exercise),
        schedule: { at },
        sound: 'default',
        // Marked like a snooze, so a reminder re-sync leaves it pending.
        extra: snoozedExtra({ planSource: 'gym', restTimer: true }),
      }]),
    });
  } catch (error) {
    console.warn('Rest alert not scheduled', error);
  }
}
