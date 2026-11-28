import { isAndroidNative } from './androidAuth';
import { LifeOSAndroidBridge } from './androidNativeSession';

/**
 * Android APK: Material You. Reads the system wallpaper palettes from the native bridge and overrides
 * the `--md-sys-color-*` tokens with an injected stylesheet. Removing it falls back to the seed
 * palette in styles/m3-tokens.css (below Android 12, setting off, or any failure).
 */

export const DYNAMIC_COLOR_STYLE_ID = 'm3-dynamic-color';

// Only the newest call may touch the DOM, so a slow read can't re-apply colours just turned off.
let latestCall = 0;

function apply(css: string | null): void {
  const existing = document.getElementById(DYNAMIC_COLOR_STYLE_ID);
  if (css === null) {
    existing?.remove();
    return;
  }
  const style = existing ?? document.head.appendChild(document.createElement('style'));
  style.id = DYNAMIC_COLOR_STYLE_ID;
  if (style.textContent !== css) style.textContent = css;
}

/** Resolves with whether the device offers wallpaper colours, or null if that wasn't determined. */
export async function syncAndroidDynamicColor(enabled: boolean): Promise<boolean | null> {
  if (!isAndroidNative()) return null;
  const call = ++latestCall;
  if (!enabled) {
    apply(null);
    return null;
  }
  try {
    const { palettes: raw } = await LifeOSAndroidBridge.getSystemPalettes();
    // Lazy: the colour library is only needed on Android 12+.
    const colors = raw ? await import('./m3/dynamicColor') : null;
    if (call !== latestCall) return null;
    const palettes = colors?.parseSystemPalettes(raw);
    apply(colors && palettes ? colors.renderDynamicColorCss(palettes) : null);
    return Boolean(palettes);
  } catch (e) {
    console.warn('[DynamicColor] could not read the system palettes', e);
    if (call === latestCall) apply(null);
    return null;
  }
}
