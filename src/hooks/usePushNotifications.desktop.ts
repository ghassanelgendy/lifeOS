import { useState } from 'react';
import { sendDesktopNotification } from '../lib/desktop';
import { desktopRemindersEnabled, setDesktopRemindersEnabled } from '../lib/desktopReminders';

/**
 * Desktop has no web push. Reminders are raised by the app itself while it runs
 * (see useDesktopLocalNotifications), so "enabled" is a local switch.
 */
export function usePushNotifications() {
  const [isEnabled, setIsEnabled] = useState(desktopRemindersEnabled);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const setEnabled = async (enabled: boolean) => {
    setDesktopRemindersEnabled(enabled);
    setIsEnabled(enabled);
    return true;
  };

  const sendTestNotification = async () => {
    setIsSendingTest(true);
    setError(null);
    try {
      await sendDesktopNotification('lifeOS Test Notification', 'Desktop reminders are working!');
      return true;
    } catch (err) {
      const failure = err instanceof Error ? err : new Error(String(err));
      setError(failure);
      throw failure;
    } finally {
      setIsSendingTest(false);
    }
  };

  return {
    supported: true,
    vapidConfigured: true,
    permission: (isEnabled ? 'granted' : 'default') as NotificationPermission,
    isEnabled,
    enable: () => setEnabled(true),
    disable: () => setEnabled(false),
    sendTestNotification,
    isEnabling: false,
    isDisabling: false,
    isSendingTest,
    error,
  };
}
