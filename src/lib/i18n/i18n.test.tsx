// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  formatWeekdayShort,
  isRtlLanguage,
  syncDocumentLanguage,
  translateKey,
  translateUiPhrase,
} from './index';
import { estimateQadaaTotal, getOnboardingCopy } from './onboardingCopy';
import { DICTIONARIES, EN_MESSAGES } from './dictionaries';
import { LanguageSelector } from '../../components/settings/LanguageSelector';
import { useUIStore } from '../../stores/useUIStore';

describe('app-wide i18n (en / ar MSA / ar-EG Egyptian Arabic)', () => {
  beforeEach(() => {
    useUIStore.setState({ language: 'en' });
    syncDocumentLanguage('en');
  });

  it('provides complete coverage of all typed keys across en, ar, and ar-EG', () => {
    const keys = Object.keys(EN_MESSAGES) as (keyof typeof EN_MESSAGES)[];
    for (const k of keys) {
      expect(DICTIONARIES.ar[k], `missing ar key ${k}`).toBeTruthy();
      expect(DICTIONARIES['ar-EG'][k], `missing ar-EG key ${k}`).toBeTruthy();
    }
  });

  it('distinguishes Modern Standard Arabic from Egyptian Arabic copy', () => {
    expect(translateKey('en', 'nav.dashboard')).toBe('Dashboard');
    expect(translateKey('ar', 'nav.dashboard')).toBe('لوحة التحكم');
    expect(translateKey('ar-EG', 'nav.dashboard')).toBe('الرئيسية');

    expect(translateKey('ar', 'nav.finance')).toBe('المالية');
    expect(translateKey('ar-EG', 'nav.finance')).toBe('الفلوس');

    expect(translateKey('ar', 'common.syncNow')).toBe('مزامنة الآن');
    expect(translateKey('ar-EG', 'common.syncNow')).toBe('حدّث دلوقتي');
  });

  it('interpolates variables into translated strings', () => {
    expect(translateKey('en', 'tasks.overdue', { count: 3 })).toBe('3 overdue');
    expect(translateKey('ar', 'tasks.overdue', { count: 3 })).toBe('3 متأخرة');
    expect(translateKey('ar-EG', 'tasks.overdue', { count: 3 })).toBe('3 متأخرين');
  });

  it('translates exact UI phrases and dynamic patterns while ignoring arbitrary user text', () => {
    expect(translateUiPhrase('Settings', 'ar')).toBe('الإعدادات');
    expect(translateUiPhrase('Buy groceries', 'ar-EG')).toBeNull();
    expect(translateUiPhrase('4 overdue', 'ar-EG')).toBe('4 متأخرين');
    expect(translateUiPhrase('Synced 5 min ago · 3 apps updated', 'ar-EG')).toBe(
      'اتحدّث من 5 دقيقة · 3 تطبيقات',
    );
    expect(translateUiPhrase('Dashboard', 'en')).toBeNull();
  });

  it('sets RTL document direction for ar and ar-EG and LTR for en', () => {
    expect(isRtlLanguage('en')).toBe(false);
    expect(isRtlLanguage('ar')).toBe(true);
    expect(isRtlLanguage('ar-EG')).toBe(true);

    syncDocumentLanguage('ar-EG');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar-EG');

    syncDocumentLanguage('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
  });

  it('LanguageSelector switches between English, MSA, and Egyptian Arabic', () => {
    render(<LanguageSelector />);
    const egButton = screen.getByRole('radio', { name: 'مصري (العامية)' });
    fireEvent.click(egButton);
    expect(useUIStore.getState().language).toBe('ar-EG');

    const msaButton = screen.getByRole('radio', { name: 'العربية الفصحى' });
    fireEvent.click(msaButton);
    expect(useUIStore.getState().language).toBe('ar');
  });

  it('translates Start to ابدأ (never من), Prayed to صليت, and weekdays to Arabic', () => {
    expect(translateUiPhrase('Start', 'ar-EG')).toBe('ابدأ');
    expect(translateUiPhrase('Start', 'ar')).toBe('ابدأ');
    expect(translateUiPhrase('Prayed', 'ar-EG')).toBe('صليت');
    expect(translateUiPhrase('Prayed', 'ar')).toBe('صليت');
    expect(translateUiPhrase('Prayed · 4:15 PM', 'ar-EG')).toBe('صليت · 4:15 PM');

    const sat = new Date(2026, 10, 28); // Saturday
    const sun = new Date(2026, 10, 29); // Sunday
    expect(formatWeekdayShort(sat, 'ar-EG')).toBe('سبت');
    expect(formatWeekdayShort(sun, 'ar-EG')).toBe('حد');
    expect(formatWeekdayShort(sun, 'ar')).toBe('أحد');
  });

  it('provides localized onboarding copy and accurate Qadaa estimation by gender and madhhab', () => {
    const egCopy = getOnboardingCopy('ar-EG');
    expect(egCopy.next.welcome).toBe('ابدأ');
    expect(Object.keys(egCopy.prayer.madhabs)).toEqual(['shafii', 'hanbali', 'hanafi', 'maliki']);

    const maleShafii = estimateQadaaTotal({ yearsMissed: 2, gender: 'male', madhab: 'shafii', dailyQadaa: 5 });
    const femaleShafii = estimateQadaaTotal({ yearsMissed: 2, gender: 'female', madhab: 'shafii', dailyQadaa: 5 });
    const maleHanafi = estimateQadaaTotal({ yearsMissed: 2, gender: 'male', madhab: 'hanafi', dailyQadaa: 5 });

    expect(femaleShafii.totalPrayers).toBeLessThan(maleShafii.totalPrayers);
    expect(maleHanafi.includesWitr).toBe(true);
    expect(maleHanafi.totalPrayers).toBeGreaterThan(maleShafii.totalPrayers);
  });
});
