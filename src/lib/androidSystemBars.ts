import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { isAndroidNative } from './androidAuth';

/**
 * Android system bars (Capacitor 9 core SystemBars plugin).
 *
 * The activity is edge-to-edge (`EdgeToEdge.enable` in MainActivity) and SystemBars runs with
 * `insetsHandling: 'css'`, so the WebView draws behind the status and navigation bars and gets the
 * bar sizes as `env(safe-area-inset-*)` and `--safe-area-inset-*`. This module only sets the bar
 * *icon* colours to match the in-app theme, which can differ from the system theme. The legacy
 * `@capacitor/status-bar` calls (`overlaysWebView`, `backgroundColor`) are iOS-only now.
 */

/** Dark UI → light icons (`DARK`); light UI → dark icons (`LIGHT`). */
export function systemBarsStyleForTheme(theme: 'light' | 'dark'): SystemBarsStyle {
  return theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
}

export async function syncAndroidSystemBars(theme: 'light' | 'dark'): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    // No `bar` option: style the status bar and the navigation/gesture bar together.
    await SystemBars.setStyle({ style: systemBarsStyleForTheme(theme) });
  } catch (e) {
    console.warn('[SystemBars] setStyle failed', e);
  }
}
