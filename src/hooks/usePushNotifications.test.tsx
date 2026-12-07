import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePushNotifications as useIos } from './usePushNotifications.ios';
import { usePushNotifications as useAndroid } from './usePushNotifications.android';
import { syncAllLocalNotifications } from '../lib/nativeBridge';
import { REMINDER_CHANNELS } from '../lib/androidNotifications';

const mocks = vi.hoisted(() => ({
  platform: { current: 'ios' },
  pending: { current: [] as { id: number; extra?: unknown }[] },
  schedule: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock('@capacitor/core', async (original) => ({
  ...(await original<typeof import('@capacitor/core')>()),
  Capacitor: { isNativePlatform: () => true, getPlatform: () => mocks.platform.current },
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: () => Promise.resolve({ display: 'granted' }),
    requestPermissions: () => Promise.resolve({ display: 'granted' }),
    createChannel: () => Promise.resolve(),
    checkExactNotificationSetting: () => Promise.resolve({ exact_alarm: 'denied' }),
    getPending: () => Promise.resolve({ notifications: mocks.pending.current }),
    schedule: mocks.schedule,
    cancel: mocks.cancel,
  },
}));
vi.mock('../lib/androidAuth', () => ({ isAndroidNative: () => mocks.platform.current === 'android' }));
vi.mock('../lib/supabase', () => ({ supabase: {} }));
vi.mock('../lib/logger', () => ({ addSystemLog: () => {} }));

const mount = (hook: typeof useIos) =>
  renderHook(() => hook(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    ),
  });

const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA');
const sync = () => syncAllLocalNotifications([{ id: 't', title: 't', due_date: tomorrow, due_time: '10:00' }], [], [], [], 0, 0);

describe('the reminders switch on a phone', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    mocks.platform.current = 'ios';
    mocks.pending.current = [{ id: 4, extra: { taskId: 't', snoozed: true } }];
  });

  it('stays off: pending reminders are cancelled and the next sync schedules nothing', async () => {
    const { result } = mount(useIos);
    await waitFor(() => expect(result.current.isEnabled).toBe(true));
    await act(() => result.current.disable());
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 4 }] });
    await sync();
    expect(mocks.schedule).not.toHaveBeenCalled();

    await act(() => result.current.enable());
    await sync();
    expect(mocks.schedule).toHaveBeenCalledTimes(1);
  });

  it('sends the Android test notification on a channel that exists', async () => {
    mocks.platform.current = 'android';
    const { result } = mount(useAndroid);
    await act(() => result.current.sendTestNotification());
    const [{ channelId }] = mocks.schedule.mock.calls[0][0].notifications;
    expect(REMINDER_CHANNELS.map((c) => c.id)).toContain(channelId);
  });
});
