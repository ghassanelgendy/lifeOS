import { describe, expect, it } from 'vitest';
import {
  appKeys,
  categoryForDomain,
  classifyApp,
  curatedApp,
  isBrowserApp,
  legacyGuess,
  normalizeAppName,
  packageId,
  uploadCategory,
  type AppInput,
} from '../../supabase/functions/_shared/appCategories.ts';

const c = (appName: string, extra?: Partial<AppInput>): string =>
  classifyApp({ appName, ...extra }).category;

describe('appCategories', () => {
  it('classifies TikTok variants, package IDs, and domain as Social even when storedCategory is Entertainment', () => {
    for (const name of ['TikTok', 'tiktok', '  TikTok Lite  ', 'تيك توك']) {
      expect(c(name, { storedCategory: 'Entertainment' })).toBe('Social');
    }

    for (const pkg of [
      'com.zhiliaoapp.musically',
      'com.zhiliaoapp.musically.go',
      'com.ss.android.ugc.trill',
    ]) {
      expect(c(pkg, { storedCategory: 'Entertainment' })).toBe('Social');
      expect(
        c('Short Video', { processPath: pkg, storedCategory: 'Entertainment' })
      ).toBe('Social');
    }

    expect(categoryForDomain('www.tiktok.com')).toBe('Social');
  });

  it('classifies curated apps accurately', () => {
    const cases: Array<readonly [string, string]> = [
      ['Instagram', 'Social'],
      ['Noon', 'Shopping'],
      ['Talabat', 'Food'],
      ['Uber', 'Navigation'],
      ['Careem', 'Navigation'],
      ['Anghami', 'Entertainment'],
      ['Shahid', 'Entertainment'],
      ['Duolingo', 'Education'],
      ['Zoom', 'Communication'],
      ['Microsoft Teams', 'Communication'],
      ['Threads', 'Social'],
      ['Tinder', 'Social'],
      ['PUBG MOBILE', 'Gaming'],
      ['Free Fire', 'Gaming'],
      ['Roblox', 'Gaming'],
      ['valU', 'Finance'],
      ['Telda', 'Finance'],
      ['Vodafone', 'Utilities'],
      ['Amazon', 'Shopping'],
      ['Jumia', 'Shopping'],
      ['Quran', 'Religion'],
      ['Google Play Store', 'System'],
      ['inDrive', 'Navigation'],
    ];

    for (const [appName, expected] of cases) {
      expect(c(appName)).toBe(expected);
    }
  });

  it('ignores legacyGuess false positives in storedCategory', () => {
    for (const name of ['Sideline', 'Aida', 'Trailer']) {
      expect(c(name, { storedCategory: legacyGuess(name) })).toBe('Uncategorized');
    }

    expect(
      c('Video Poker', { storedCategory: legacyGuess('Video Poker') })
    ).not.toBe('Development');
  });

  it('classifies the known app corpus even with storedCategory from legacyGuess', () => {
    const corpus = [
      'Google Chrome',
      'Microsoft Edge',
      'Mozilla Firefox',
      'Android Studio',
      'Visual Studio',
      'Windows Terminal',
      'IntelliJ',
      'Xcode',
      'Git Bash',
      'GitHub',
      'Samsung Notes',
      'Sticky Notes',
      'VLC',
      'MX Player',
      'Telegram Desktop',
      'WhatsApp Beta',
      'Google Messages',
      'Facebook Messenger',
      'Signal Private Messenger',
      'Steam Client',
      'Samsung Health',
      'Control Panel',
      'HERE WeGo Maps',
    ];

    for (const name of corpus) {
      expect(c(name, { storedCategory: legacyGuess(name) })).not.toBe(
        'Uncategorized'
      );
    }

    expect(
      c('Android Studio', { storedCategory: legacyGuess('Android Studio') })
    ).toBe('Development');
    expect(
      c('WhatsApp Beta', { storedCategory: legacyGuess('WhatsApp Beta') })
    ).toBe('Communication');
    expect(
      c('Facebook Messenger', {
        storedCategory: legacyGuess('Facebook Messenger'),
      })
    ).toBe('Communication');
    expect(c('chrome.exe', { storedCategory: legacyGuess('chrome.exe') })).toBe(
      'Web Browsing'
    );
  });

  it('prefers Android package ID over localized app name', () => {
    expect(
      c('ميديا', {
        processPath: 'com.instagram.android',
        platform: 'android',
      })
    ).toBe('Social');
  });

  it('does not treat Windows paths as package IDs', () => {
    expect(
      packageId({
        appName: 'x',
        processPath: 'C:\\a\\b.exe',
        platform: 'windows',
      })
    ).toBeNull();
  });

  it('applies overrides with pkg key taking precedence over name key and curated rules', () => {
    const byName = classifyApp(
      {
        appName: 'Instagram',
        processPath: 'com.instagram.android',
        platform: 'android',
      },
      { 'name:instagram': 'Work' }
    );
    expect(byName).toEqual({
      category: 'Work',
      confidence: 1,
      source: 'override',
    });

    const byPkg = classifyApp(
      {
        appName: 'Instagram',
        processPath: 'com.instagram.android',
        platform: 'android',
      },
      {
        'name:instagram': 'Work',
        'pkg:com.instagram.android': 'Research',
      }
    );
    expect(byPkg).toEqual({
      category: 'Research',
      confidence: 1,
      source: 'override',
    });
  });

  it('keeps custom storedCategory on unknown apps and lets osCategory beat storedCategory', () => {
    expect(
      classifyApp({ appName: 'My Custom App', storedCategory: 'Work' })
    ).toEqual({
      category: 'Work',
      confidence: 0.7,
      source: 'stored',
    });

    expect(
      classifyApp({
        appName: 'Unknown App',
        storedCategory: 'Work',
        osCategory: 'game',
      })
    ).toEqual({
      category: 'Gaming',
      confidence: 0.8,
      source: 'os',
    });
  });

  it('resolves uploadCategory without discarding tracker-provided categories', () => {
    expect(uploadCategory({ appName: 'Android Studio' }, 'Development')).toBe(
      'Development'
    );
    expect(uploadCategory({ appName: 'Instagram' }, 'Entertainment')).toBe(
      'Social'
    );
    expect(uploadCategory({ appName: 'Zzz Chrome' }, null)).toBe(
      'Uncategorized'
    );
  });

  it('detects browser apps accurately without substring false positives', () => {
    for (const browser of [
      'Brave Browser',
      'Mozilla Firefox',
      'Opera Mini',
      'Samsung Internet Browser',
      'Google Chrome Beta',
      'Arc',
      'msedge.exe',
    ]) {
      expect(isBrowserApp(browser)).toBe(true);
    }

    for (const nonBrowser of ['Search', 'Archero', 'Operator']) {
      expect(isBrowserApp(nonBrowser)).toBe(false);
    }
  });

  it('handles normalization, appKeys, curated confidence, package keywords, and fallback', () => {
    expect(normalizeAppName('  القرآنُ الكَرِيم  ')).toBe('القران الكريم');
    expect(normalizeAppName('Chrome.EXE')).toBe('chrome');
    expect(
      appKeys({
        appName: 'Instagram',
        processPath: 'com.instagram.android',
        platform: 'android',
      })
    ).toEqual(['pkg:com.instagram.android', 'name:instagram']);

    expect(curatedApp({ appName: 'WhatsApp Beta' })).toEqual({
      category: 'Communication',
      confidence: 0.9,
      source: 'curated',
    });

    expect(
      classifyApp({
        appName: 'Puzzle',
        processPath: 'com.example.games.puzzle',
        platform: 'android',
      })
    ).toEqual({
      category: 'Gaming',
      confidence: 0.6,
      source: 'keyword',
    });

    expect(
      classifyApp({ appName: 'com.android.bluetooth' })
    ).toEqual({
      category: 'System',
      confidence: 0.5,
      source: 'keyword',
    });

    expect(
      classifyApp({ appName: 'Totally Unknown App' }, undefined, () => ({
        category: 'CustomFallback',
        confidence: 0.4,
        source: 'none',
      }))
    ).toEqual({
      category: 'CustomFallback',
      confidence: 0.4,
      source: 'none',
    });
  });
});
