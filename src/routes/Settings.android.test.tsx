import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import SettingsWeb from './Settings.web';

// The page's sections fetch data; only which of them are rendered is under test.
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'a@b.invalid' } }) }));
vi.mock('../hooks/useTasks', () => ({ useTaskLists: () => ({ data: [] }) }));
vi.mock('../hooks/useHabits', () => ({
  useArchivedHabits: () => ({ data: [] }),
  useUnarchiveHabit: () => ({ mutate: vi.fn() }),
}));
vi.mock('../hooks/usePushNotifications', () => ({
  usePushNotifications: () => ({ isSupported: false, isSubscribed: false, permission: 'default' }),
}));
vi.mock('../hooks/usePrayerHabits', () => ({
  usePrayerNotificationSettings: () => ({ settings: {}, isLoading: false, update: vi.fn() }),
}));
vi.mock('../components/AISettingsSection', () => ({ AISettingsSection: () => null }));
vi.mock('../components/AccountSecuritySection', () => ({ AccountSecuritySection: () => null }));
vi.mock('../components/BankAccountsSettingsSection', () => ({ BankAccountsSettingsSection: () => null }));
vi.mock('../components/QuranOfflineDownloader', () => ({ QuranOfflineDownloader: () => null }));
vi.mock('../components/integrations/DeviceSyncHub', () => ({ DeviceSyncHub: () => null }));
vi.mock('../components/settings/PageWidgetsSection', () => ({ PageWidgetsSection: () => null }));

beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
});

const renderSettings = (androidSection?: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <SettingsWeb androidSection={androidSection} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

const sectionNav = () => screen.getByRole('navigation', { name: 'Settings sections' });

describe('Settings with the Android section', () => {
  it('adds the section and drops desktop and browser options', () => {
    const { container } = renderSettings(<p>android section</p>);
    expect(screen.getByText('android section')).toBeTruthy();
    expect(within(sectionNav()).getByRole('button', { name: 'Android' })).toBeTruthy();
    expect(container.querySelector('#settings-extension')).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Desktop system tray' })).toBeNull();
    expect(screen.queryByLabelText('Platform UI theme')).toBeNull();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(container.querySelector('[data-android-settings]')).toBeTruthy();
  });

  it('replaces the web push section and prayer reminder row with the Android one', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <SettingsWeb androidSection={<p>android section</p>} androidNotifications={<p>android notifications</p>} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('android notifications')).toBeTruthy();
    expect(screen.queryByText('Task reminders')).toBeNull();
    expect(screen.queryByText('Prayer reminders')).toBeNull();
    expect(container.querySelector('#settings-prayer')).toBeTruthy();
  });

  it('leaves the web page as it was', () => {
    const { container } = renderSettings();
    expect(within(sectionNav()).queryByRole('button', { name: 'Android' })).toBeNull();
    expect(container.querySelector('#settings-extension')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Desktop system tray' })).toBeTruthy();
    expect(screen.getByLabelText('Platform UI theme')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeTruthy();
    expect(container.querySelector('[data-android-settings]')).toBeNull();
  });
});
