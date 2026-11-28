import { AndroidSettingsSection } from '../components/settings/AndroidSettingsSection';
import { isAndroidNative } from '../lib/androidAuth';
import SettingsWeb from './Settings.web';

/** Android: the web settings plus the "Android" section, without the desktop and browser options. */
export default function Settings() {
  return <SettingsWeb androidSection={isAndroidNative() ? <AndroidSettingsSection /> : undefined} />;
}
