import { useEffect } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { isAndroidNative } from '../lib/androidAuth';
import { haptic, installHapticListeners, refreshSystemHapticSetting, type HapticKind } from '../lib/haptics';

/** The one haptics helper for components. No-op off Android or with system touch feedback off. */
export function useHaptics(): (kind: HapticKind) => void {
  return haptic;
}

/** Android APK only, mounted once: declarative haptics, and the system setting at start and resume. */
export function useAndroidHaptics(): void {
  useEffect(() => {
    if (!isAndroidNative()) return;
    void refreshSystemHapticSetting();
    // The user can change the system setting while the app is in the background.
    const listener = CapacitorApp.addListener('resume', () => void refreshSystemHapticSetting());
    const uninstall = installHapticListeners();
    return () => {
      uninstall();
      void listener.then((l) => l.remove());
    };
  }, []);
}
