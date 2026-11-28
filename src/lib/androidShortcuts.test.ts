import { describe, expect, it } from 'vitest';
import { parseAndroidShortcutUrl } from './androidShortcuts';

describe('parseAndroidShortcutUrl', () => {
  it('maps all 4 Android home-screen shortcuts from shortcuts.xml', () => {
    expect(parseAndroidShortcutUrl('lifeos://finance?quick=expense')).toEqual({
      to: '/finance?quick=expense',
      state: { triggerAdd: true },
      warmEvent: { name: 'app-trigger-add-finance' },
    });

    expect(parseAndroidShortcutUrl('lifeos://tasks?quick=add')).toEqual({
      to: '/tasks?quick=add',
      state: { triggerAdd: true },
      warmEvent: { name: 'lifeos:openNewTask' },
    });

    expect(parseAndroidShortcutUrl('lifeos://braindump')).toEqual({
      to: '/dashboard?open=braindump',
      warmEvent: { name: 'lifeos:openBrainDump', detail: { text: '', autoAnalyze: false } },
    });

    expect(parseAndroidShortcutUrl('lifeos://quran')).toEqual({
      to: '/quran',
      quranPosition: { page: undefined, surah: undefined, mode: undefined, tab: undefined },
      warmEvent: { name: 'lifeos:openQuran', detail: { page: undefined, surah: undefined, mode: undefined, tab: undefined } },
    });
  });

  it('ignores OAuth callback URLs and non-lifeos URLs', () => {
    expect(parseAndroidShortcutUrl('lifeos://auth/callback?code=abc')).toBeNull();
    expect(parseAndroidShortcutUrl('https://lifeos.app/dashboard')).toBeNull();
    expect(parseAndroidShortcutUrl('not-a-url')).toBeNull();
  });

  it('preserves text on braindump and page/surah on quran deep links', () => {
    const bd = parseAndroidShortcutUrl('lifeos://braindump?text=Buy%20milk');
    expect(bd?.to).toBe('/dashboard?open=braindump&text=Buy+milk');
    expect(bd?.warmEvent?.detail).toEqual({ text: 'Buy milk', autoAnalyze: true });

    const q = parseAndroidShortcutUrl('lifeos://quran?page=562&surah=67&mode=reading');
    expect(q?.quranPosition).toEqual({ page: 562, surah: 67, mode: 'reading', tab: undefined });
  });
});
