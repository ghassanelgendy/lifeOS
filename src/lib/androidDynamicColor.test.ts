import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DYNAMIC_COLOR_STYLE_ID, syncAndroidDynamicColor } from './androidDynamicColor';
import { SYSTEM_PALETTE_NAMES, SYSTEM_SHADE_TONES } from './m3/dynamicColor';

const mocks = vi.hoisted(() => ({ native: true, getSystemPalettes: vi.fn() }));
vi.mock('./androidAuth', () => ({ isAndroidNative: () => mocks.native }));
vi.mock('./androidNativeSession', () => ({
  LifeOSAndroidBridge: { getSystemPalettes: mocks.getSystemPalettes },
}));

const palettes = Object.fromEntries(
  SYSTEM_PALETTE_NAMES.map((name) => [
    name,
    Object.fromEntries(Object.keys(SYSTEM_SHADE_TONES).map((shade) => [shade, '#123456'])),
  ]),
);
const style = () => document.getElementById(DYNAMIC_COLOR_STYLE_ID);

describe('syncAndroidDynamicColor', () => {
  beforeEach(() => {
    mocks.native = true;
    mocks.getSystemPalettes.mockReset().mockResolvedValue({ palettes });
    style()?.remove();
  });

  it('does nothing off Android', async () => {
    mocks.native = false;
    expect(await syncAndroidDynamicColor(true)).toBeNull();
    expect(mocks.getSystemPalettes).not.toHaveBeenCalled();
    expect(style()).toBeNull();
  });

  it('injects one stylesheet and removes it when turned off', async () => {
    expect(await syncAndroidDynamicColor(true)).toBe(true);
    await syncAndroidDynamicColor(true);
    expect(document.querySelectorAll(`#${DYNAMIC_COLOR_STYLE_ID}`)).toHaveLength(1);
    expect(style()?.textContent).toContain('--md-sys-color-primary: #123456;');
    await syncAndroidDynamicColor(false);
    expect(style()).toBeNull();
  });

  it('falls back to the seed palette below Android 12', async () => {
    await syncAndroidDynamicColor(true);
    mocks.getSystemPalettes.mockResolvedValue({ palettes: null });
    expect(await syncAndroidDynamicColor(true)).toBe(false);
    expect(style()).toBeNull();
  });

  it('falls back when the bridge fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mocks.getSystemPalettes.mockRejectedValue(new Error('not implemented'));
    expect(await syncAndroidDynamicColor(true)).toBeNull();
    expect(style()).toBeNull();
    warn.mockRestore();
  });

  it('does not re-apply colours turned off while the read was in flight', async () => {
    const pending = syncAndroidDynamicColor(true);
    await syncAndroidDynamicColor(false);
    await pending;
    expect(style()).toBeNull();
  });
});
