import { useEffect } from 'react';
import { isAndroidNative } from '../lib/androidAuth';
import { LifeOSAndroidBridge } from '../lib/androidNativeSession';
import { appFontStack } from '../lib/appFont';
import { useUIStore } from '../stores/useUIStore';

/** Android APK only: applies the Settings text size and typeface to the whole app. */
export function useAndroidFont(): void {
  const scale = useUIStore((s) => s.appFontScale);
  const family = useUIStore((s) => s.appFontFamily);

  useEffect(() => {
    if (!isAndroidNative()) return;
    // Native text zoom reaches px-sized text too, which a root font-size change would miss.
    // An APK older than this setting rejects the call and keeps its size.
    void Promise.resolve(LifeOSAndroidBridge.setTextZoom({ percent: scale ?? 100 })).catch(() => undefined);
  }, [scale]);

  useEffect(() => {
    if (!isAndroidNative()) return;
    const root = document.documentElement;
    const stack = appFontStack(family);
    if (stack) {
      root.style.setProperty('--app-font', stack);
      root.setAttribute('data-app-font', family);
    } else {
      root.style.removeProperty('--app-font');
      root.removeAttribute('data-app-font');
    }
  }, [family]);
}
