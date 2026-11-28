import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AndroidNotificationSettings } from './AndroidNotificationSettings';

const mocks = vi.hoisted(() => ({
  bridge: { getPermissionSnapshot: vi.fn(), requestCapability: vi.fn(), openSettingsScreen: vi.fn() },
  listChannels: vi.fn(),
  changeExact: vi.fn(),
  setAll: vi.fn(),
  test: vi.fn(),
}));

vi.mock('../../lib/androidNativeSession', () => ({ LifeOSAndroidBridge: mocks.bridge }));
vi.mock('../../lib/nativeBridge', () => ({ sendTestNotification: mocks.test }));
vi.mock('../../lib/androidNotifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/androidNotifications')>()),
  ensureReminderChannels: () => Promise.resolve(),
  exactAlarmsAllowed: () => Promise.resolve(false),
}));
vi.mock('../../hooks/usePrayerHabits', () => ({
  usePrayerNotificationSettings: () => ({
    isLoading: false,
    prayerHabitsCount: 5,
    allEnabled: false,
    setAllEnabled: mocks.setAll,
    isUpdating: false,
  }),
}));
vi.mock('@capacitor/app', () => ({
  App: { addListener: () => Promise.resolve({ remove: () => Promise.resolve() }) },
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: { listChannels: mocks.listChannels, changeExactNotificationSetting: mocks.changeExact },
}));

const renderSettings = () =>
  render(
    <MemoryRouter>
      <AndroidNotificationSettings />
    </MemoryRouter>,
  );

describe('AndroidNotificationSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.bridge.getPermissionSnapshot.mockResolvedValue({ capabilities: { notifications: 'granted' } });
    mocks.listChannels.mockResolvedValue({ channels: [{ id: 'habits', importance: 0 }] });
    mocks.bridge.openSettingsScreen.mockResolvedValue(undefined);
  });

  it('shows each channel and opens its system settings', async () => {
    renderSettings();
    expect(await screen.findByText('Allowed on this phone')).toBeTruthy();
    expect(screen.getByText('Off · Habit and Quran wird reminders')).toBeTruthy();
    expect(screen.getByText('On · Prayer time alerts')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Finance/ }));
    await waitFor(() =>
      expect(mocks.bridge.openSettingsScreen).toHaveBeenCalledWith({ screen: 'channel', channelId: 'finance' }),
    );
  });

  it('turns on exact timing and prayer reminders, and sends a test', async () => {
    renderSettings();
    await screen.findByText('Allowed on this phone');
    const [exact, prayers] = screen.getAllByRole('button', { name: 'Turn on' });
    fireEvent.click(exact);
    fireEvent.click(prayers);
    fireEvent.click(screen.getByRole('button', { name: 'Send test' }));
    await waitFor(() => expect(mocks.test).toHaveBeenCalled());
    expect(mocks.changeExact).toHaveBeenCalled();
    expect(mocks.setAll).toHaveBeenCalledWith(true);
  });

  it('asks for permission, falling back to settings when Android no longer asks', async () => {
    mocks.bridge.getPermissionSnapshot.mockResolvedValue({ capabilities: { notifications: 'denied' } });
    mocks.bridge.requestCapability.mockResolvedValue({ granted: false, canAskAgain: false });
    renderSettings();
    fireEvent.click(await screen.findByRole('button', { name: 'Allow' }));
    await waitFor(() =>
      expect(mocks.bridge.openSettingsScreen).toHaveBeenCalledWith({ screen: 'notifications' }),
    );
    expect((screen.getByRole('button', { name: 'Send test' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
