import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PermissionsOnboarding from './PermissionsOnboarding.android';
import type { PermissionSnapshot } from '../lib/androidPermissions/permissions';

const mocks = vi.hoisted(() => ({
  bridge: {
    getPermissionSnapshot: vi.fn(),
    requestCapability: vi.fn(),
    openSettingsScreen: vi.fn(),
  },
  resume: { current: () => {} },
}));

vi.mock('../lib/consent', () => ({ ensureConsent: () => Promise.resolve(true) }));
vi.mock('../lib/androidNativeSession', () => ({ LifeOSAndroidBridge: mocks.bridge }));
vi.mock('../lib/androidAuth', () => ({ isAndroidNative: () => true }));
vi.mock('../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' }, loading: false }) }));
vi.mock('@capacitor/app', () => ({
  App: {
    addListener: (_event: string, cb: () => void) => {
      mocks.resume.current = cb;
      return Promise.resolve({ remove: () => Promise.resolve() });
    },
  },
}));

const snapshot = (over: Partial<PermissionSnapshot['capabilities']> = {}): PermissionSnapshot => ({
  sdkInt: 34,
  installedFromStore: false,
  capabilities: {
    notifications: 'denied',
    sms: 'denied',
    usageAccess: 'denied',
    healthConnect: 'denied',
    battery: 'denied',
    ...over,
  },
});

function renderScreen() {
  return render(
    <MemoryRouter initialEntries={['/permissions']}>
      <Routes>
        <Route path="/permissions" element={<PermissionsOnboarding />} />
        <Route path="/" element={<p>home screen</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const row = (name: string) => screen.getByRole('listitem', { name });

describe('PermissionsOnboarding (android)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
    mocks.bridge.getPermissionSnapshot.mockResolvedValue(snapshot());
    mocks.bridge.openSettingsScreen.mockResolvedValue(undefined);
  });

  it('has one row with one Allow button per capability', async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Allow Bank SMS' })).toBeEnabled());
    expect(screen.getAllByRole('button', { name: /^Allow / })).toHaveLength(5);
  });

  it('re-reads granted state on resume', async () => {
    renderScreen();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Allow Usage access' })).toBeEnabled());
    mocks.bridge.getPermissionSnapshot.mockResolvedValue(snapshot({ usageAccess: 'granted' }));
    act(() => mocks.resume.current());
    await waitFor(() => expect(within(row('Usage access')).getByText('Allowed')).toBeInTheDocument());
  });

  it('explains the restricted-settings block and opens App info', async () => {
    mocks.bridge.requestCapability.mockResolvedValue({ granted: false, canAskAgain: false });
    renderScreen();
    const allow = screen.getByRole('button', { name: 'Allow Bank SMS' });
    await waitFor(() => expect(allow).toBeEnabled());
    fireEvent.click(allow);

    const help = await within(row('Bank SMS')).findByRole('status');
    expect(help).toHaveTextContent('can’t be automated');
    expect(help).toHaveTextContent('Allow restricted settings');
    expect(mocks.bridge.requestCapability).toHaveBeenCalledWith({ capability: 'sms' });
    fireEvent.click(within(help).getByRole('button', { name: 'Open App info' }));
    expect(mocks.bridge.openSettingsScreen).toHaveBeenCalledWith({ screen: 'app' });
  });

  it('can be skipped, and is then marked as seen', async () => {
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Skip for now' }));
    expect(screen.getByText('home screen')).toBeInTheDocument();
    expect(window.localStorage.getItem('lifeos_android_permissions_seen:u1')).toBe('1');
  });
});
