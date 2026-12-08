import { fireEvent, render, screen, within } from '@testing-library/react';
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

const renderSettings = (androidSection?: React.ReactNode, url = '/settings') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[url]}>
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

  it('lists the sections and opens one at a time', () => {
    const { container } = renderSettings(<p>android section</p>);
    const pane = () => container.querySelector('[data-settings-pane]')!;
    expect(pane().className).toContain('hidden');
    expect(screen.queryByRole('button', { name: 'All Settings' })).toBeNull();
    fireEvent.click(within(sectionNav()).getByRole('button', { name: 'Bottom bar' }));
    expect(screen.queryByRole('navigation', { name: 'Settings sections' })).toBeNull();
    expect(pane().className).not.toContain('hidden');
    expect(container.querySelector('style')!.textContent).toContain(':not(#settings-bottombar)');
  });

  it('reorders the bottom bar', () => {
    renderSettings(<p>android section</p>, '/settings?section=bottombar');
    fireEvent.change(screen.getByLabelText('Position 1'), { target: { value: '/finance' } });
    expect((screen.getByLabelText('Position 1') as HTMLSelectElement).value).toBe('/finance');
    expect((screen.getByLabelText('Position 4') as HTMLSelectElement).value).toBe('/dashboard');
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

  it('disables auto-download Quran audio and explains why on iOS web/PWA', () => {
    const origNav = globalThis.navigator;
    vi.stubGlobal('navigator', {
      ...origNav,
      onLine: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15',
    });
    try {
      renderSettings();
      fireEvent.click(screen.getByRole('button', { name: 'All Settings' }));
      const toggle = screen.getByRole('switch', { name: 'Auto-download Quran audio' }) as HTMLButtonElement;
      expect(toggle.disabled).toBe(true);
      expect(toggle.getAttribute('aria-checked')).toBe('false');
      expect(
        screen.getByText(/Unavailable on iOS web\/PWA because network type cannot be detected/),
      ).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
