import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AndroidSettingsSection } from './AndroidSettingsSection';

const mocks = vi.hoisted(() => ({
  bridge: {
    getPermissionSnapshot: vi.fn(),
    getAutomationStatus: vi.fn(),
    getHealthStatus: vi.fn(),
    triggerScreenTimeSyncNow: vi.fn(),
    triggerHealthSyncNow: vi.fn(),
  },
  configure: vi.fn(),
  resume: { current: () => {} },
}));

vi.mock('../../lib/androidNativeSession', () => ({ LifeOSAndroidBridge: mocks.bridge }));
vi.mock('../../lib/nativeBridge', () => ({ syncAndroidNativeBridge: mocks.configure }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@capacitor/app', () => ({
  App: {
    getInfo: () => Promise.resolve({ version: '1.2', build: '7' }),
    addListener: (_event: string, cb: () => void) => {
      mocks.resume.current = cb;
      return Promise.resolve({ remove: () => Promise.resolve() });
    },
  },
}));

const renderSection = () =>
  render(
    <MemoryRouter>
      <AndroidSettingsSection />
    </MemoryRouter>,
  );

describe('AndroidSettingsSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bridge.getPermissionSnapshot.mockResolvedValue({
      sdkInt: 34,
      installedFromStore: false,
      capabilities: {
        notifications: 'granted',
        sms: 'denied',
        usageAccess: 'granted',
        healthConnect: 'unavailable',
        battery: 'denied',
      },
    });
    mocks.bridge.getAutomationStatus.mockResolvedValue({
      hasSmsPermission: false,
      hasUsageStatsPermission: true,
      lastScreenTimeSync: null,
    });
    mocks.bridge.getHealthStatus.mockResolvedValue({ availability: 'unsupported', permission: 'denied' });
    mocks.bridge.triggerScreenTimeSyncNow.mockResolvedValue({});
  });

  it('shows permissions, sync status and the app version', async () => {
    renderSection();
    expect(await screen.findByText('2 of 4 allowed')).toBeTruthy();
    expect(screen.getByRole('link', { name: /App permissions/ }).getAttribute('href')).toBe('/permissions');
    expect(screen.getByRole('switch', { name: 'Wallpaper colours' })).toBeTruthy();
    expect(screen.getByText('Not synced yet')).toBeTruthy();
    expect(screen.getByText('Needs Android 9 or newer')).toBeTruthy();
    expect(screen.getByText('Off · SMS access not allowed')).toBeTruthy();
    expect(screen.getByText(/^1\.2 \(build 7\) · web bundle /)).toBeTruthy();
  });

  it('runs only the syncs that are allowed', async () => {
    renderSection();
    await screen.findByText('2 of 4 allowed');
    fireEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() => expect(mocks.bridge.getAutomationStatus).toHaveBeenCalledTimes(2));
    expect(mocks.configure).toHaveBeenCalledWith('u1');
    expect(mocks.bridge.triggerScreenTimeSyncNow).toHaveBeenCalledTimes(1);
    expect(mocks.bridge.triggerHealthSyncNow).not.toHaveBeenCalled();
  });

  it('re-reads on resume and survives a failing read', async () => {
    mocks.bridge.getHealthStatus.mockRejectedValue(new Error('old APK'));
    renderSection();
    expect(await screen.findByText('Status unavailable')).toBeTruthy();
    expect(screen.getByText('2 of 4 allowed')).toBeTruthy();
    await act(async () => mocks.resume.current());
    expect(mocks.bridge.getPermissionSnapshot).toHaveBeenCalledTimes(2);
  });
});
