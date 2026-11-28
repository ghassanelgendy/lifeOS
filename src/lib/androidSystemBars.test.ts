import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setStyle, platform } = vi.hoisted(() => ({
  setStyle: vi.fn(async () => {}),
  platform: { native: false, name: 'web' },
}));

vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: {
      ...actual.Capacitor,
      isNativePlatform: () => platform.native,
      getPlatform: () => platform.name,
    },
    SystemBars: { setStyle },
  };
});

import { SystemBarsStyle } from '@capacitor/core';
import { syncAndroidSystemBars, systemBarsStyleForTheme } from './androidSystemBars';

describe('androidSystemBars', () => {
  beforeEach(() => {
    setStyle.mockClear();
    platform.native = false;
    platform.name = 'web';
  });

  it('maps the app theme to the bar icon style', () => {
    expect(systemBarsStyleForTheme('dark')).toBe(SystemBarsStyle.Dark);
    expect(systemBarsStyleForTheme('light')).toBe(SystemBarsStyle.Light);
  });

  it('does nothing on web', async () => {
    await syncAndroidSystemBars('dark');
    expect(setStyle).not.toHaveBeenCalled();
  });

  it('does nothing on iOS (StatusBar plugin owns the bar there)', async () => {
    platform.native = true;
    platform.name = 'ios';
    await syncAndroidSystemBars('dark');
    expect(setStyle).not.toHaveBeenCalled();
  });

  it('styles both bars on Android', async () => {
    platform.native = true;
    platform.name = 'android';
    await syncAndroidSystemBars('dark');
    expect(setStyle).toHaveBeenCalledWith({ style: SystemBarsStyle.Dark });
    await syncAndroidSystemBars('light');
    expect(setStyle).toHaveBeenLastCalledWith({ style: SystemBarsStyle.Light });
  });

  it('swallows native errors', async () => {
    platform.native = true;
    platform.name = 'android';
    setStyle.mockRejectedValueOnce(new Error('not implemented'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(syncAndroidSystemBars('light')).resolves.toBeUndefined();
    warn.mockRestore();
  });
});
