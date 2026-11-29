// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AndroidUsageAccessCard } from './AndroidUsageAccessCard';

const mocks = vi.hoisted(() => ({
  isAndroidNative: vi.fn(() => true),
  bridge: {
    getAutomationStatus: vi.fn(),
    requestUsageStatsPermission: vi.fn(),
    triggerScreenTimeSyncNow: vi.fn(),
  },
  syncBridge: vi.fn(),
}));

vi.mock('@capacitor/app', () => ({
  App: { addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })) },
}));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../lib/androidAuth', () => ({ isAndroidNative: () => mocks.isAndroidNative() }));
vi.mock('../../lib/androidNativeSession', () => ({ LifeOSAndroidBridge: mocks.bridge }));
vi.mock('../../lib/nativeBridge', () => ({ syncAndroidNativeBridge: mocks.syncBridge }));

function renderCard() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AndroidUsageAccessCard />
    </QueryClientProvider>,
  );
}

describe('AndroidUsageAccessCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isAndroidNative.mockReturnValue(true);
  });

  it('shows Allow Usage Access when permission is not granted', async () => {
    mocks.bridge.getAutomationStatus.mockResolvedValue({
      isAndroid: true,
      hasSmsPermission: false,
      hasUsageStatsPermission: false,
      isConfigured: true,
      lastScreenTimeSync: null,
    });
    renderCard();
    expect(await screen.findByText('Allow Usage Access')).toBeTruthy();
    expect(screen.getByText('Access needed')).toBeTruthy();
  });

  it('shows Sync now and triggers native sync when permission is granted', async () => {
    mocks.bridge.getAutomationStatus.mockResolvedValue({
      isAndroid: true,
      hasSmsPermission: true,
      hasUsageStatsPermission: true,
      isConfigured: true,
      lastScreenTimeSync: { at: Date.now() - 60_000, state: 'uploaded', ok: true, appsUploaded: 4 },
    });
    mocks.bridge.triggerScreenTimeSyncNow.mockResolvedValue({ triggered: true });
    renderCard();
    const btn = await screen.findByRole('button', { name: /sync now/i });
    fireEvent.click(btn);
    await waitFor(() => expect(mocks.bridge.triggerScreenTimeSyncNow).toHaveBeenCalledTimes(1));
  });
});
