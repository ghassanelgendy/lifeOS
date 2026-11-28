import { AndroidNotificationSettings } from '../components/settings/AndroidNotificationSettings';
import { AndroidSettingsSection } from '../components/settings/AndroidSettingsSection';
import { isAndroidNative } from '../lib/androidAuth';
import SettingsWeb from './Settings.web';

/** Android: the web settings plus the "Android" section, without the desktop and browser options. */
export default function Settings() {
  const apk = isAndroidNative();
  return (
    <SettingsWeb
      androidSection={apk ? <AndroidSettingsSection /> : undefined}
      androidNotifications={apk ? <AndroidNotificationSettings /> : undefined}
    />
  );
}
