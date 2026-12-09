import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

  it.each(['android', 'ios'] as const)(
    'skips a %s bundle that needs a newer app than the installed one',
    async (platform) => {
      platformState.platform = platform;
      updaterMock.current.mockResolvedValue({ bundle: { id: 'builtin' }, native: '3.4.1' });
      const fetchSpy = publish({ ...update, minNativeVersion: '3.5.0' });
      await run();

      expect(updaterMock.download).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    }
  );

  it('detects strictly older semver versions so a newer binary is never downgraded by OTA', async () => {
    const { isOlderVersion } = await import('./otaUpdater');
    expect(isOlderVersion('3.1.0', '3.2.0')).toBe(true);
    expect(isOlderVersion('2.9.9', '3.0.0')).toBe(true);
    expect(isOlderVersion('3.2.0', '3.2.0')).toBe(false);
    expect(isOlderVersion('3.2.1', '3.2.0')).toBe(false);
    expect(isOlderVersion('abc', '3.2.0')).toBe(false);
  });

  it('keeps package.json version at or above scripts/ota-native-floor and in sync with iOS MARKETING_VERSION', async () => {
    const { isOlderVersion } = await import('./otaUpdater');
    const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');
    const pkgVersion = (JSON.parse(read('package.json')) as { version: string }).version.trim();
    const floor = read('scripts/ota-native-floor').trim();
    expect(floor).toMatch(/^\d+\.\d+\.\d+$/);
    expect(isOlderVersion(pkgVersion, floor)).toBe(false);

    const pbxproj = read('ios/App/App.xcodeproj/project.pbxproj');
    const marketingVersions = [...pbxproj.matchAll(/MARKETING_VERSION\s*=\s*([^;]+);/g)].map((m) =>
      m[1].trim()
    );
    expect(marketingVersions.length).toBeGreaterThanOrEqual(2);
    for (const version of marketingVersions) {
      expect(version).toBe(pkgVersion);
    }
  });
});
