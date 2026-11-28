import { useEffect } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { isAndroidNative } from '../lib/androidAuth';
import { syncAndroidDynamicColor } from '../lib/androidDynamicColor';
import { useDynamicColorStore } from '../stores/useDynamicColorStore';

/** Android APK only: apply wallpaper colours at startup, on setting change and on resume. */
export function useAndroidDynamicColor(): void {
  const enabled = useDynamicColorStore((s) => s.enabled);
  const setSupported = useDynamicColorStore((s) => s.setSupported);
  useEffect(() => {
    if (!isAndroidNative()) return;
    const sync = () => {
      void syncAndroidDynamicColor(enabled).then((supported) => {
        if (supported !== null) setSupported(supported);
      });
    };
    sync();
    // The wallpaper can change while the app is in the background.
    const listener = CapacitorApp.addListener('resume', sync);
    return () => {
      void listener.then((l) => l.remove());
    };
  }, [enabled, setSupported]);
}
