import { act, render, screen } from '@testing-library/react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { NotificationTapRouter } from './NotificationTapRouter';
import { setupNotificationActionListeners } from '../lib/nativeBridge';
import { openInAppRoute } from '../lib/openInAppRoute';

const mocks = vi.hoisted(() => ({ listener: { current: undefined as undefined | ((r: unknown) => Promise<void>) } }));

vi.mock('@capacitor/core', async (original) => ({
  ...(await original<typeof import('@capacitor/core')>()),
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    addListener: (_e: string, cb: (r: unknown) => Promise<void>) => {
      mocks.listener.current = cb;
      return Promise.resolve({ remove: () => Promise.resolve() });
    },
  },
}));
vi.mock('../lib/androidAuth', () => ({ isAndroidNative: () => false }));
vi.mock('../lib/logger', () => ({ addSystemLog: () => {} }));

function Where() {
  return <p>{useLocation().pathname}</p>;
}
const tap = (extra: Record<string, unknown>) =>
  act(() => mocks.listener.current!({ actionId: 'tap', notification: { id: 1, extra } }));

describe('tapping a reminder on iOS', () => {
  it('navigates in the app, including a tap that arrived before the router', async () => {
    setupNotificationActionListeners({}, {});
    await tap({ habitId: 'h1', date: '2026-12-05' });
    render(<BrowserRouter><NotificationTapRouter /><Where /></BrowserRouter>);
    expect(screen.getByText('/habits')).toBeInTheDocument();
    await tap({ calendarEventId: 'e1' });
    expect(screen.getByText('/calendar')).toBeInTheDocument();
    act(() => openInAppRoute('/tasks?quick=add'));
    expect(screen.getByText('/tasks')).toBeInTheDocument();
  });
});
