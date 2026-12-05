import { describe, expect, it } from 'vitest';
import {
  fetchAppCategories,
  type AppCategoriesBridge,
  type AppCategoriesStore,
} from './useAndroidAppCategories';

function createMapStore(): AppCategoriesStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('fetchAppCategories', () => {
  it('asks the bridge once for package-like names and asks nothing on the second call', async () => {
    const store = createMapStore();
    const calls: string[][] = [];
    const bridge: AppCategoriesBridge = {
      async getAppCategories({ packages }) {
        calls.push(packages);
        return {
          categories: {
            'com.instagram.android': 'social',
            'com.spotify.music': 'audio',
          },
        };
      },
    };

    const input = [
      'com.instagram.android',
      'com.spotify.music',
      'com.unknown.apppkg',
      'com.instagram.android',
      'chrome.exe',
      'Spotify.app',
      'Notepad',
      '',
    ];

    const first = await fetchAppCategories(input, bridge, store);
    expect(calls).toEqual([['com.instagram.android', 'com.spotify.music', 'com.unknown.apppkg']]);
    expect(first).toEqual({
      'com.instagram.android': 'social',
      'com.spotify.music': 'audio',
    });

    const second = await fetchAppCategories(input, bridge, store);
    expect(calls).toHaveLength(1);
    expect(second).toEqual({
      'com.instagram.android': 'social',
      'com.spotify.music': 'audio',
    });
  });

  it('returns cached categories on bridge rejection and asks again next time', async () => {
    const store = createMapStore();
    const calls: string[][] = [];
    let shouldReject = false;

    const bridge: AppCategoriesBridge = {
      async getAppCategories({ packages }) {
        calls.push(packages);
        if (shouldReject) {
          throw new Error('UNIMPLEMENTED');
        }
        const categories: Record<string, string> = {};
        if (packages.includes('com.instagram.android')) categories['com.instagram.android'] = 'social';
        if (packages.includes('com.supercell.clashroyale')) categories['com.supercell.clashroyale'] = 'game';
        return { categories };
      },
    };

    const seeded = await fetchAppCategories(['com.instagram.android'], bridge, store);
    expect(seeded).toEqual({ 'com.instagram.android': 'social' });
    expect(calls).toEqual([['com.instagram.android']]);

    shouldReject = true;
    const afterFailure = await fetchAppCategories(
      ['com.instagram.android', 'com.supercell.clashroyale'],
      bridge,
      store,
    );
    expect(calls).toEqual([['com.instagram.android'], ['com.supercell.clashroyale']]);
    expect(afterFailure).toEqual({ 'com.instagram.android': 'social' });

    shouldReject = false;
    const afterRetry = await fetchAppCategories(
      ['com.instagram.android', 'com.supercell.clashroyale'],
      bridge,
      store,
    );
    expect(calls).toEqual([
      ['com.instagram.android'],
      ['com.supercell.clashroyale'],
      ['com.supercell.clashroyale'],
    ]);
    expect(afterRetry).toEqual({
      'com.instagram.android': 'social',
      'com.supercell.clashroyale': 'game',
    });
  });

  it('ignores storage write errors and still returns fetched categories', async () => {
    const store: AppCategoriesStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const bridge: AppCategoriesBridge = {
      async getAppCategories() {
        return { categories: { 'com.google.android.youtube': 'video' } };
      },
    };

    const result = await fetchAppCategories(['com.google.android.youtube'], bridge, store);
    expect(result).toEqual({ 'com.google.android.youtube': 'video' });
  });
});
