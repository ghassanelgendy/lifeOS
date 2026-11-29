import { beforeEach, describe, expect, it, vi } from 'vitest';

const platformState = { native: true, platform: 'android' as 'android' | 'ios' | 'web' };

const updaterMock = {
  notifyAppReady: vi.fn().mockResolvedValue({}),
  current: vi.fn().mockResolvedValue({ bundle: { id: 'builtin' } }),
  reset: vi.fn().mockResolvedValue(undefined),
  download: vi.fn(),
  set: vi.fn(),
};

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => platformState.native,
    getPlatform: () => platformState.platform,
  },
}));

vi.mock('@capgo/capacitor-updater', () => ({
  CapacitorUpdater: updaterMock,
}));

describe('otaUpdater', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    platformState.native = true;
    platformState.platform = 'android';
  });

  it('never downloads the iOS OTA bundle on Android', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const { checkAndApplyUpdates } = await import('./otaUpdater');
    await checkAndApplyUpdates();

    expect(updaterMock.notifyAppReady).toHaveBeenCalledTimes(1);
    expect(updaterMock.download).not.toHaveBeenCalled();
    expect(updaterMock.set).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('resets back to builtin if an Android install previously applied a non-builtin OTA bundle', async () => {
    updaterMock.current.mockResolvedValueOnce({ bundle: { id: 'ios-bundle-123' } });
    const { checkAndApplyUpdates } = await import('./otaUpdater');
    await checkAndApplyUpdates();

    expect(updaterMock.reset).toHaveBeenCalledTimes(1);
  });

  it('detects strictly older semver versions so a newer binary is never downgraded by OTA', async () => {
    const { isOlderVersion } = await import('./otaUpdater');
    expect(isOlderVersion('3.1.0', '3.2.0')).toBe(true);
    expect(isOlderVersion('2.9.9', '3.0.0')).toBe(true);
    expect(isOlderVersion('3.2.0', '3.2.0')).toBe(false);
    expect(isOlderVersion('3.2.1', '3.2.0')).toBe(false);
    expect(isOlderVersion('abc', '3.2.0')).toBe(false);
  });
});
