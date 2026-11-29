import { act, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AndroidNotifications } from './AndroidNotifications';

const mocks = vi.hoisted(() => ({
  android: { current: true },
  user: { current: { id: 'u1' } as { id: string } | null },
  tasks: { current: undefined as unknown[] | undefined },
  empty: [] as unknown[],
  resume: { current: () => {} },
  sync: vi.fn(),
  listen: vi.fn(),
  getPending: vi.fn(),
  cancel: vi.fn(),
}));

vi.mock('../lib/androidAuth', () => ({ isAndroidNative: () => mocks.android.current }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user.current, loading: false }) }));
vi.mock('../hooks/useTasks', () => ({ useTasks: () => ({ data: mocks.tasks.current }) }));
vi.mock('../hooks/useHabits', () => ({
  useHabits: () => ({ data: mocks.empty }),
  useTodayHabitLogs: () => ({ data: mocks.empty }),
  useHabitAverages: () => ({ data: undefined }),
}));
vi.mock('../hooks/useCalendar', () => ({ useCalendarEvents: () => ({ data: mocks.empty }) }));
vi.mock('../lib/supabase', () => {
  const query = {
    select: () => query,
    eq: () => query,
    then: (resolve: (v: unknown) => void) => resolve({ data: [], error: null }),
  };
  return { supabase: { from: () => query } };
});
vi.mock('../lib/queryClient', () => ({ queryClient: {} }));
vi.mock('../lib/nativeBridge', () => ({
  registerNotificationActionTypes: () => Promise.resolve(),
  setupNotificationActionListeners: mocks.listen,
  syncAllLocalNotifications: mocks.sync,
}));
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (_event: string, cb: () => void) => {
      mocks.resume.current = cb;
      return Promise.resolve({ remove: () => Promise.resolve() });
    },
  },
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    createChannel: () => Promise.resolve(),
    getPending: mocks.getPending,
    cancel: mocks.cancel,
    removeAllDeliveredNotifications: () => Promise.resolve(),
  },
}));

const tree = () => (
  <QueryClientProvider client={client}>
    <MemoryRouter>
      <AndroidNotifications />
    </MemoryRouter>
  </QueryClientProvider>
);
let client: QueryClient;
const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(400)));

describe('AndroidNotifications', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    client = new QueryClient();
    mocks.android.current = true;
    mocks.user.current = { id: 'u1' };
    mocks.tasks.current = [];
    mocks.getPending.mockResolvedValue({ notifications: [{ id: 7 }] });
  });
  afterEach(() => vi.useRealTimers());

  it('waits for the data, then syncs on load and on resume', async () => {
    mocks.tasks.current = undefined;
    const view = render(tree());
    await settle();
    expect(mocks.sync).not.toHaveBeenCalled();

    mocks.tasks.current = [];
    view.rerender(tree());
    await settle();
    expect(mocks.sync).toHaveBeenCalledTimes(1);

    await act(async () => mocks.resume.current());
    await settle();
    expect(mocks.sync).toHaveBeenCalledTimes(2);
    // One listener however often it renders.
    expect(mocks.listen.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('cancels pending reminders when signed out', async () => {
    mocks.user.current = null;
    render(tree());
    await settle();
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }] });
    expect(mocks.sync).not.toHaveBeenCalled();
  });

  it('does nothing off Android', async () => {
    mocks.android.current = false;
    render(tree());
    await settle();
    expect(mocks.sync).not.toHaveBeenCalled();
    expect(mocks.getPending).not.toHaveBeenCalled();
  });
});
