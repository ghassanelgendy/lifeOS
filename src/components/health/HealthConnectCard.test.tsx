import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HealthConnectCard, SLEEP_SEEN_KEY } from './HealthConnectCard';
import type { HealthStatus } from '../../lib/androidHealth/status';

const mocks = vi.hoisted(() => ({
  bridge: {
    getHealthStatus: vi.fn(),
    triggerHealthSyncNow: vi.fn(),
    requestCapability: vi.fn(),
    openSettingsScreen: vi.fn(),
    openHealthConnectStore: vi.fn(),
  },
  configure: vi.fn(),
  resume: { current: () => {} },
}));

vi.mock('../../lib/consent', () => ({ ensureConsent: () => Promise.resolve(true) }));
vi.mock('../../lib/androidNativeSession', () => ({ LifeOSAndroidBridge: mocks.bridge }));
vi.mock('../../lib/androidAuth', () => ({ isAndroidNative: () => true }));
vi.mock('../../lib/nativeBridge', () => ({ syncAndroidNativeBridge: mocks.configure }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, loading: false }) }));
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (_event: string, cb: () => void) => {
      mocks.resume.current = cb;
      return Promise.resolve({ remove: () => Promise.resolve() });
    },
  },
}));

const status = (over: Partial<HealthStatus> = {}): HealthStatus => ({
  availability: 'available',
  permission: 'granted',
  backgroundAllowed: true,
  backgroundSupported: true,
  lastSync: null,
  ...over,
});

function renderCard() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(
    <QueryClientProvider client={client}>
      <HealthConnectCard />
    </QueryClientProvider>,
  );
  return { invalidate };
}

const button = (name: string) => screen.queryByRole('button', { name });

describe('HealthConnectCard', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mocks.bridge.getHealthStatus.mockResolvedValue(status());
    mocks.configure.mockResolvedValue(undefined);
  });

  it('syncs on demand, shows the result and refetches sleep once', async () => {
    mocks.bridge.triggerHealthSyncNow.mockResolvedValue({
      at: Date.now(),
      state: 'uploaded',
      ok: true,
      uploaded: { sleep: 4, daily: 0, workouts: 0 },
      sleepUpdatedAt: 5000,
    });
    const { invalidate } = renderCard();
    expect(await screen.findByText('Not synced yet')).toBeInTheDocument();
    fireEvent.click(button('Sync now')!);
    expect(await screen.findByText('Synced just now · 4 sleep segments')).toBeInTheDocument();
    expect(mocks.configure).toHaveBeenCalledWith('u1');
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['sleep'] });
    expect(window.localStorage.getItem(SLEEP_SEEN_KEY)).toBe('5000');
  });

  it('does not refetch sleep it has already seen', async () => {
    window.localStorage.setItem(SLEEP_SEEN_KEY, '5000');
    mocks.bridge.getHealthStatus.mockResolvedValue(
      status({ lastSync: { at: Date.now(), state: 'no_changes', ok: true, sleepUpdatedAt: 5000 } }),
    );
    const { invalidate } = renderCard();
    expect(await screen.findByText('Checked just now · up to date')).toBeInTheDocument();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('links to the Play Store when Health Connect is missing', async () => {
    mocks.bridge.getHealthStatus.mockResolvedValue(status({ availability: 'needs_install', permission: 'denied' }));
    mocks.bridge.openHealthConnectStore.mockResolvedValue(undefined);
    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Get Health Connect' }));
    expect(mocks.bridge.openHealthConnectStore).toHaveBeenCalled();
    expect(button('Sync now')).toBeNull();
    expect(button('Allow access')).toBeNull();
  });

  it('asks for access, then offers settings once Android stops asking', async () => {
    mocks.bridge.getHealthStatus.mockResolvedValue(status({ permission: 'denied', backgroundAllowed: false }));
    mocks.bridge.requestCapability.mockResolvedValue({ granted: false, canAskAgain: false });
    renderCard();
    fireEvent.click(await screen.findByRole('button', { name: 'Allow access' }));
    expect(await screen.findByRole('button', { name: 'Open Health Connect' })).toBeInTheDocument();
    expect(button('Sync now')).toBeNull();
  });

  it('re-reads access on resume and explains missing background access', async () => {
    mocks.bridge.getHealthStatus.mockResolvedValue(status({ permission: 'denied' }));
    renderCard();
    await screen.findByRole('button', { name: 'Allow access' });
    mocks.bridge.getHealthStatus.mockResolvedValue(status({ backgroundAllowed: false }));
    act(() => mocks.resume.current());
    await waitFor(() => expect(button('Allow background sync')).not.toBeNull());
    expect(button('Sync now')).not.toBeNull();
  });

  it('offers only Sync now where background reads are unsupported', async () => {
    mocks.bridge.getHealthStatus.mockResolvedValue(status({ backgroundAllowed: false, backgroundSupported: false }));
    renderCard();
    expect(await screen.findByText(/can’t sync in the background/)).toBeInTheDocument();
    expect(button('Allow background sync')).toBeNull();
    expect(button('Sync now')).not.toBeNull();
  });
});
