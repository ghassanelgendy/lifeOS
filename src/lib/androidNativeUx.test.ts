import { beforeEach, describe, expect, it, vi } from 'vitest';

const platformState = { native: true, platform: 'android' as 'android' | 'ios' | 'web' };

const hapticsMock = {
  impact: vi.fn(),
  notification: vi.fn(),
  selectionChanged: vi.fn(),
  vibrate: vi.fn(),
};

const localNotifMock = {
  createChannel: vi.fn(),
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  schedule: vi.fn(),
  getPending: vi.fn(),
  cancel: vi.fn(),
  registerActionTypes: vi.fn(),
  addListener: vi.fn(),
};

vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({}),
  Capacitor: {
    isNativePlatform: () => platformState.native,
    getPlatform: () => platformState.platform,
    registerPlugin: () => ({}),
  },
}));

vi.mock('@capacitor/haptics', () => ({
  Haptics: hapticsMock,
  ImpactStyle: { Light: 'LIGHT', Medium: 'MEDIUM', Heavy: 'HEAVY' },
  NotificationType: { Success: 'SUCCESS', Error: 'ERROR' },
}));

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: localNotifMock,
}));

vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn() } }));
vi.mock('@capacitor/keyboard', () => ({ Keyboard: { setStyle: vi.fn(), setAccessoryBarVisible: vi.fn() }, KeyboardStyle: { Dark: 'DARK', Light: 'LIGHT' } }));
vi.mock('@capacitor/status-bar', () => ({ StatusBar: { setStyle: vi.fn() }, Style: { Dark: 'DARK', Light: 'LIGHT' } }));
vi.mock('@capacitor/splash-screen', () => ({ SplashScreen: { hide: vi.fn() } }));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }));
vi.mock('@capawesome/capacitor-badge', () => ({ Badge: { checkPermissions: vi.fn(), requestPermissions: vi.fn(), clear: vi.fn() } }));

describe('Android native haptics and notification channels', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    platformState.native = true;
    platformState.platform = 'android';
  });

  it('creates all Android notification channels once on Android', async () => {
    const { ensureAndroidNotificationChannels, ANDROID_NOTIFICATION_CHANNELS } = await import('./nativeBridge');
    await ensureAndroidNotificationChannels();

    expect(localNotifMock.createChannel).toHaveBeenCalledTimes(ANDROID_NOTIFICATION_CHANNELS.length);
    const ids = localNotifMock.createChannel.mock.calls.map(([arg]) => arg.id);
    expect(ids).toEqual(['lifeos-tasks', 'lifeos-habits', 'lifeos-prayers', 'lifeos-events', 'lifeos-general']);
  });

  it('triggers selection, impact, notification haptics and falls back to vibrate on Android failure', async () => {
    const { triggerHaptics } = await import('./nativeBridge');

    await triggerHaptics('selection');
    expect(hapticsMock.selectionChanged).toHaveBeenCalledTimes(1);

    await triggerHaptics('success');
    expect(hapticsMock.notification).toHaveBeenCalledWith({ type: 'SUCCESS' });

    hapticsMock.impact.mockRejectedValueOnce(new Error('disabled'));
    await triggerHaptics('medium');
    expect(hapticsMock.vibrate).toHaveBeenCalledWith({ duration: 22 });
  });

  it('schedules Android test notifications with channelId, smallIcon, and allowWhileIdle', async () => {
    localNotifMock.checkPermissions.mockResolvedValueOnce({ display: 'granted' });
    localNotifMock.schedule.mockResolvedValueOnce({});

    const { sendTestNotification } = await import('./nativeBridge');
    await sendTestNotification();

    expect(localNotifMock.schedule).toHaveBeenCalledTimes(1);
    const scheduled = localNotifMock.schedule.mock.calls[0][0].notifications[0];
    expect(scheduled.channelId).toBe('lifeos-general');
    expect(scheduled.smallIcon).toBe('ic_stat_lifeos');
    expect(scheduled.schedule.allowWhileIdle).toBe(true);
  });
});
