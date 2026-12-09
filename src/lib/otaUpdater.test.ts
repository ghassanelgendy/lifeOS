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
    localStorage.clear();
    platformState.native = true;
    platformState.platform = 'android';
  });

  const publish = (manifest: object) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(manifest)));
  const run = async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.invalid');
    vi.resetModules();
    const { checkAndApplyUpdates } = await import('./otaUpdater');
    await checkAndApplyUpdates();
  };
  const update = { version: '999.0.0', commit: 'abc', url: 'update.zip', checksum: 'sum' };

  it.each([
    ['android', 'version-android.json'],
    ['ios', 'version.json'],
  ] as const)('reads the %s manifest and applies its bundle', async (platform, file) => {
    platformState.platform = platform;
    updaterMock.download.mockResolvedValue({ id: 'new' });
    const fetchSpy = publish(update);
    await run();

    expect(String(fetchSpy.mock.calls[0][0]).endsWith(`/app-updates/${file}`)).toBe(true);
    expect(updaterMock.set).toHaveBeenCalledWith({ id: 'new' });
    fetchSpy.mockRestore();
  });

  it('tells the caller what happened', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.invalid');
    vi.resetModules();
    const { checkAndApplyUpdates } = await import('./otaUpdater');
    updaterMock.download.mockResolvedValue({ id: 'new' });
    const fetchSpy = publish(update);
    expect((await checkAndApplyUpdates()).status).toBe('updated');
    fetchSpy.mockResolvedValue(new Response('no', { status: 500 }));
    expect((await checkAndApplyUpdates()).status).toBe('error');
    platformState.native = false;
    expect((await checkAndApplyUpdates()).status).toBe('unsupported');
    fetchSpy.mockRestore();
  });

  it('skips a bundle that needs a newer app than the installed one', async () => {
    updaterMock.current.mockResolvedValue({ bundle: { id: 'builtin' }, native: '3.2.6' });
    const fetchSpy = publish({ ...update, minNativeVersion: '3.3.0' });
    await run();

    expect(updaterMock.download).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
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
