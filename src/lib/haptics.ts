import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isAndroidNative } from './androidAuth';
import { LifeOSAndroidBridge } from './androidNativeSession';

/**
 * Android APK haptics (DESIGN.md › Layout and interaction). Components use `useHaptics`; plain
 * tappable elements only need a `data-haptic` attribute (see `hapticForClick`). Everything here is
 * a no-op off Android, so web, desktop and iOS behave as before.
 *
 * The Capacitor plugin drives the vibrator directly, which does not reliably follow the system
 * "Touch feedback" switch, so that setting is read natively and checked here.
 */
export type HapticKind = 'selection' | 'confirm' | 'toggleOff' | 'longPress' | 'destructive';

let systemEnabled = true;

/** Whether the system's touch feedback is on, as of the last `refreshSystemHapticSetting`. */
export function systemHapticsEnabled(): boolean {
  return systemEnabled;
}

export async function refreshSystemHapticSetting(): Promise<void> {
  if (!isAndroidNative()) return;
  try {
    const { enabled } = await LifeOSAndroidBridge.getHapticSettings();
    systemEnabled = enabled !== false;
  } catch {
    // Keep the last known value.
  }
}

async function play(kind: HapticKind): Promise<void> {
  switch (kind) {
    case 'selection':
      // The plugin only vibrates for `selectionChanged` between a start and an end.
      await Haptics.selectionStart();
      await Haptics.selectionChanged();
      await Haptics.selectionEnd();
      return;
    case 'confirm':
      return Haptics.notification({ type: NotificationType.Success });
    case 'toggleOff':
      return Haptics.impact({ style: ImpactStyle.Light });
    case 'longPress':
      return Haptics.impact({ style: ImpactStyle.Medium });
    case 'destructive':
      return Haptics.impact({ style: ImpactStyle.Heavy });
  }
}

export function haptic(kind: HapticKind): void {
  if (!isAndroidNative() || !systemEnabled) return;
  // A missing vibrator or plugin must never break the interaction itself.
  void play(kind).catch(() => undefined);
}

const TOGGLES = '[role="switch"], [role="checkbox"], input[type="checkbox"]';
// The nearest of these owns a click: a plain button inside a haptic row stays silent.
const CLICK_OWNERS = `[data-haptic], ${TOGGLES}, button, a, input, select, textarea, label, [role="button"]`;

/**
 * The haptic for a click on `target`, judged before the app's handlers run:
 * - `data-haptic="complete"` + `data-haptic-checked` (current state): completion controls.
 * - `data-haptic="selection" | "destructive"`: that effect. Any other value: silent.
 * - switches and checkboxes: confirm when turning on, light tap when turning off.
 */
export function hapticForClick(target: EventTarget | null): HapticKind | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest(CLICK_OWNERS);
  if (!el || el.matches(':disabled, [aria-disabled="true"]')) return null;

  const declared = el.getAttribute('data-haptic');
  if (declared === 'selection' || declared === 'destructive') return declared;
  if (declared === 'complete') {
    return el.getAttribute('data-haptic-checked') === 'true' ? 'toggleOff' : 'confirm';
  }
  if (declared !== null || !el.matches(TOGGLES)) return null;

  // A native checkbox has already flipped when `click` is dispatched; ARIA state has not.
  const turningOn =
    el instanceof HTMLInputElement ? el.checked : el.getAttribute('aria-checked') !== 'true';
  return turningOn ? 'confirm' : 'toggleOff';
}

/** Document-level listeners for declarative haptics. Returns the uninstall function. */
export function installHapticListeners(doc: Document = document): () => void {
  const onClick = (e: Event) => {
    const kind = hapticForClick(e.target);
    if (kind) haptic(kind);
  };
  // Android WebView raises `contextmenu` for a long press.
  const onContextMenu = (e: Event) => {
    if (e.target instanceof Element && e.target.closest('[data-haptic-longpress]')) haptic('longPress');
  };
  // Capture phase: runs before React handlers, so `stopPropagation` there can't silence it.
  doc.addEventListener('click', onClick, true);
  doc.addEventListener('contextmenu', onContextMenu, true);
  return () => {
    doc.removeEventListener('click', onClick, true);
    doc.removeEventListener('contextmenu', onContextMenu, true);
  };
}
