import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isAndroidNative } from './androidAuth';
import { LifeOSAndroidBridge } from './androidNativeSession';
import { haptic, hapticForClick, installHapticListeners, refreshSystemHapticSetting } from './haptics';

vi.mock('@capacitor/haptics', () => ({
  Haptics: {
    impact: vi.fn(async () => {}),
    notification: vi.fn(async () => {}),
    selectionStart: vi.fn(async () => {}),
    selectionChanged: vi.fn(async () => {}),
    selectionEnd: vi.fn(async () => {}),
  },
  ImpactStyle: { Light: 'LIGHT', Medium: 'MEDIUM', Heavy: 'HEAVY' },
  NotificationType: { Success: 'SUCCESS' },
}));
vi.mock('./androidAuth', () => ({ isAndroidNative: vi.fn(() => true) }));
vi.mock('./androidNativeSession', () => ({ LifeOSAndroidBridge: { getHapticSettings: vi.fn() } }));

const setting = vi.mocked(LifeOSAndroidBridge.getHapticSettings);

const html = (markup: string) => {
  document.body.innerHTML = markup;
  return document.body.querySelector('[data-t]')!;
};

beforeEach(async () => {
  vi.mocked(isAndroidNative).mockReturnValue(true);
  setting.mockResolvedValue({ enabled: true });
  await refreshSystemHapticSetting();
  vi.clearAllMocks();
  vi.mocked(isAndroidNative).mockReturnValue(true);
});

describe('haptic', () => {
  it('maps each kind to a plugin effect', async () => {
    haptic('confirm');
    haptic('toggleOff');
    haptic('longPress');
    haptic('destructive');
    haptic('selection');
    expect(Haptics.notification).toHaveBeenCalledWith({ type: NotificationType.Success });
    expect(vi.mocked(Haptics.impact).mock.calls.map(([o]) => o?.style)).toEqual([
      ImpactStyle.Light,
      ImpactStyle.Medium,
      ImpactStyle.Heavy,
    ]);
    await vi.waitFor(() => expect(Haptics.selectionEnd).toHaveBeenCalled());
    expect(Haptics.selectionChanged).toHaveBeenCalled();
  });

  it('does nothing off Android', () => {
    vi.mocked(isAndroidNative).mockReturnValue(false);
    haptic('destructive');
    expect(Haptics.impact).not.toHaveBeenCalled();
  });

  it('follows the system touch feedback setting', async () => {
    setting.mockResolvedValue({ enabled: false });
    await refreshSystemHapticSetting();
    haptic('destructive');
    expect(Haptics.impact).not.toHaveBeenCalled();

    setting.mockResolvedValue({ enabled: true });
    await refreshSystemHapticSetting();
    haptic('destructive');
    expect(Haptics.impact).toHaveBeenCalledTimes(1);
  });

  it('keeps the last setting if the bridge fails, and swallows plugin errors', async () => {
    setting.mockRejectedValue(new Error('no bridge'));
    await refreshSystemHapticSetting();
    vi.mocked(Haptics.impact).mockRejectedValueOnce(new Error('no vibrator'));
    haptic('destructive');
    expect(Haptics.impact).toHaveBeenCalled();
  });
});

describe('hapticForClick', () => {
  it.each([
    ['<button role="switch" aria-checked="false" data-t></button>', 'confirm'],
    ['<button role="switch" aria-checked="true" data-t></button>', 'toggleOff'],
    ['<button role="checkbox" aria-checked="false"><svg data-t></svg></button>', 'confirm'],
    ['<button data-haptic="complete" data-haptic-checked="false" data-t></button>', 'confirm'],
    ['<button data-haptic="complete" data-haptic-checked="true" data-t></button>', 'toggleOff'],
    ['<div data-haptic="complete" data-haptic-checked="false"><span data-t></span></div>', 'confirm'],
    ['<button data-haptic="destructive" data-t></button>', 'destructive'],
    ['<button data-haptic="selection" data-t></button>', 'selection'],
    ['<div data-haptic="complete"><button data-t></button></div>', null],
    ['<div data-haptic="complete"><h3 data-haptic="none" data-t></h3></div>', null],
    ['<button data-haptic="destructive" disabled data-t></button>', null],
    ['<button data-t>plain</button>', null],
  ])('%s -> %s', (markup, expected) => {
    expect(hapticForClick(html(markup))).toBe(expected);
  });

  it('reads a native checkbox after it has flipped', () => {
    const seen: unknown[] = [];
    const box = html('<input type="checkbox" data-t>') as HTMLInputElement;
    box.addEventListener('click', (e) => seen.push(hapticForClick(e.target)));
    box.click();
    box.click();
    expect(seen).toEqual(['confirm', 'toggleOff']);
  });
});

describe('installHapticListeners', () => {
  it('fires on clicks even if the app stops propagation, and on marked long presses', () => {
    const uninstall = installHapticListeners();
    const button = html('<button data-haptic="destructive" data-t></button>') as HTMLButtonElement;
    button.addEventListener('click', (e) => e.stopPropagation());
    button.click();
    expect(Haptics.impact).toHaveBeenLastCalledWith({ style: ImpactStyle.Heavy });

    const row = html('<div data-haptic-longpress=""><span data-t></span></div>');
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    expect(Haptics.impact).toHaveBeenLastCalledWith({ style: ImpactStyle.Medium });

    uninstall();
    vi.mocked(Haptics.impact).mockClear();
    row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    expect(Haptics.impact).not.toHaveBeenCalled();
  });
});
