/** The app's review list: in the plugin's encrypted store on Android, in memory in demo builds. */
import { Capacitor } from '@capacitor/core';
import { LifeOSAndroidBridge, shouldUseNativeAuthStorage } from '../androidNativeSession';
import { DEMO_MODE } from '../demo/demoMode';
import { createReviewStore, type TextStorage } from './reviewStore';

/** SecureStore is wiped on sign-out, and the list with it. */
const KEY = 'lifeos_sms_review';

const nativeStorage: TextStorage = {
  get: async () => (await LifeOSAndroidBridge.storageGetItem({ key: KEY })).value,
  set: (value) => LifeOSAndroidBridge.storageSetItem({ key: KEY, value }),
};

/** Demo builds have no phone behind them: they start with synthetic messages. */
function demoStorage(): TextStorage {
  let value: Promise<string> | null = null;
  const seeded = () => (value ??= import('./demoReview').then((m) => m.demoReviewList()));
  return {
    get: seeded,
    set: async (next) => {
      value = Promise.resolve(next);
    },
  };
}

export function smsReviewAvailable(): boolean {
  return DEMO_MODE || shouldUseNativeAuthStorage(import.meta.env.MODE, Capacitor.getPlatform(), DEMO_MODE);
}

export const smsReviewStore = createReviewStore(DEMO_MODE ? demoStorage() : nativeStorage);
