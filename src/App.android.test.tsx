/**
 * The Android app starts from App.ios.tsx (platform fallback). Its Android-only pieces were once
 * left behind in another entry file and silently stopped running, so this renders that entry as
 * the Android app and checks they are mounted.
 */
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ran = vi.hoisted(() => new Set<string>());
const platform = vi.hoisted(() => ({ android: true }));
const mark = vi.hoisted(() => (name: string) => () => {
  ran.add(name);
  return null;
});

// No network: the entry starts background requests as soon as it mounts.
vi.hoisted(() => {
  globalThis.fetch = async () => new Response('[]', { headers: { 'content-type': 'application/json' } });
});

vi.mock('./lib/androidAuth', async (original) => ({
  ...(await original<typeof import('./lib/androidAuth')>()),
  isAndroidNative: () => platform.android,
}));
vi.mock('./components/AndroidAuthDeepLinks', () => ({ AndroidAuthDeepLinks: mark('auth') }));
vi.mock('./components/AndroidBackNavigation', () => ({ AndroidBackNavigation: mark('back') }));
vi.mock('./components/AndroidNotifications', () => ({
  AndroidNotifications: mark('notifications'),
  IosNotifications: () => null,
}));
vi.mock('./hooks/useAndroidDynamicColor', () => ({ useAndroidDynamicColor: mark('colors') }));
vi.mock('./hooks/useHaptics', async (original) => ({
  ...(await original<typeof import('./hooks/useHaptics')>()),
  useAndroidHaptics: mark('haptics'),
}));
vi.mock('./hooks/useAndroidKeyboardInset', () => ({ useAndroidKeyboardInset: mark('keyboard') }));
vi.mock('./hooks/useAndroidSmsImport', async (original) => ({
  ...(await original<typeof import('./hooks/useAndroidSmsImport')>()),
  useAndroidSmsImport: mark('sms'),
}));
vi.mock('./lib/androidSystemBars', () => ({
  syncAndroidSystemBars: async () => void ran.add('systemBars'),
}));

import App from './App.ios';

describe('Android app entry', () => {
  afterEach(cleanup);

  it('mounts every Android integration', async () => {
    render(<App />);
    await waitFor(() =>
      expect([...ran].sort()).toEqual(
        ['auth', 'back', 'colors', 'haptics', 'keyboard', 'notifications', 'sms', 'systemBars'],
      ),
    );
  });
});
