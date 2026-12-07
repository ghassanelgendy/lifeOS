import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { useOpenReminderTap } from '../hooks/useOpenReminderTap';
import { setNotificationTapHandler } from '../lib/nativeBridge';
import { isAndroidNative } from '../lib/androidAuth';

function TapRouter() {
  const open = useOpenReminderTap();
  useEffect(() => {
    setNotificationTapHandler(open);
    return () => setNotificationTapHandler(null);
  }, [open]);
  return null;
}

/** iOS reminder taps (Android has <AndroidNotifications />). Renders nothing; must be inside the Router. */
export function NotificationTapRouter() {
  return Capacitor.isNativePlatform() && !isAndroidNative() ? <TapRouter /> : null;
}
