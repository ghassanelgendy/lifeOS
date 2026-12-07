import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LifeOSAndroidBridge, type LifeOSAndroidBridgePluginType } from '../lib/androidNativeSession';
import { DEMO_MODE } from '../lib/demo/demoMode';

const CACHE_KEY = 'lifeos_android_app_categories_v1';
const EMPTY: Record<string, string> = {};
const PACKAGE_NAME_RE = /^[a-zA-Z]\w*(\.\w+)+$/;

interface AppCategoryCache {
  categories: Record<string, string>;
  asked: string[];
}

export type AppCategoriesBridge = Pick<LifeOSAndroidBridgePluginType, 'getAppCategories'>;
export type AppCategoriesStore = Pick<Storage, 'getItem' | 'setItem'>;

function isPackageLike(value: string): boolean {
  if (!PACKAGE_NAME_RE.test(value)) return false;
  const lower = value.toLowerCase();
  return !lower.endsWith('.exe') && !lower.endsWith('.app');
}

function readCache(store: Pick<Storage, 'getItem'> | undefined): AppCategoryCache {
  if (!store) return { categories: {}, asked: [] };
  try {
    const raw = store.getItem(CACHE_KEY);
    if (!raw) return { categories: {}, asked: [] };
    const parsed = JSON.parse(raw) as Partial<AppCategoryCache> | null;
    if (!parsed || typeof parsed !== 'object') return { categories: {}, asked: [] };
    const categories: Record<string, string> = {};
    if (parsed.categories && typeof parsed.categories === 'object') {
      for (const [k, v] of Object.entries(parsed.categories)) {
        if (typeof v === 'string') categories[k] = v;
      }
    }
    const asked = Array.isArray(parsed.asked)
      ? parsed.asked.filter((v): v is string => typeof v === 'string')
      : [];
    return { categories, asked };
  } catch {
    return { categories: {}, asked: [] };
  }
}

function writeCache(store: Pick<Storage, 'setItem'> | undefined, cache: AppCategoryCache): void {
  if (!store) return;
  try {
    store.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage errors (private mode, quota exceeded, etc.).
  }
}

function getLocalStorage(): AppCategoriesStore | undefined {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}

function isActive(): boolean {
  return import.meta.env.MODE === 'android' && Capacitor.getPlatform() === 'android' && !DEMO_MODE;
}

/**
 * Queries the native bridge for Android app categories of packages not yet asked,
 * caches both results and asked packages locally, and returns the merged map.
 * If the bridge rejects (e.g. older APK), returns cached categories without marking them asked.
 */
export async function fetchAppCategories(
  packages: string[],
  bridge: AppCategoriesBridge,
  store: AppCategoriesStore,
): Promise<Record<string, string>> {
  const cache = readCache(store);
  const askedSet = new Set(cache.asked);
  const toAsk: string[] = [];
  const seen = new Set<string>();

  for (const pkg of packages) {
    if (!isPackageLike(pkg) || askedSet.has(pkg) || seen.has(pkg)) continue;
    seen.add(pkg);
    toAsk.push(pkg);
  }

  if (toAsk.length === 0) {
    return cache.categories;
  }

  try {
    const result = await bridge.getAppCategories({ packages: toAsk });
    const incoming = result?.categories ?? {};
    const mergedCategories: Record<string, string> = { ...cache.categories };
    for (const [pkg, category] of Object.entries(incoming)) {
      if (typeof category === 'string' && category) {
        mergedCategories[pkg] = category;
      }
    }
    for (const pkg of toAsk) {
      askedSet.add(pkg);
    }
    writeCache(store, {
      categories: mergedCategories,
      asked: Array.from(askedSet),
    });
    return mergedCategories;
  } catch {
    return cache.categories;
  }
}

/**
 * Android APK only: reads Android's own app categories for the given package names on-device
 * (never uploaded). Returns a stable object reference between renders.
 */
export function useAndroidAppCategories(packages: string[]): Record<string, string> {
  const active = isActive();
  const key = active
    ? Array.from(new Set(packages.filter(isPackageLike))).sort().join(',')
    : '';

  const [categories, setCategories] = useState<Record<string, string>>(() => {
    if (!active) return EMPTY;
    const cached = readCache(getLocalStorage()).categories;
    return Object.keys(cached).length > 0 ? cached : EMPTY;
  });

  useEffect(() => {
    if (!active || !key) return;
    const store = getLocalStorage();
    if (!store) return;
    let cancelled = false;
    const list = key.split(',');
    void fetchAppCategories(list, LifeOSAndroidBridge, store).then((next) => {
      if (cancelled) return;
      setCategories((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    });
    return () => {
      cancelled = true;
    };
  }, [active, key]);

  return active ? categories : EMPTY;
}
