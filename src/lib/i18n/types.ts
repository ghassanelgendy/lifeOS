export type AppLanguage = 'en' | 'ar' | 'ar-EG';

export interface LanguageOption {
  code: AppLanguage;
  nativeLabel: string;
  englishLabel: string;
  shortLabel: string;
  dir: 'ltr' | 'rtl';
  intlLocale: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  {
    code: 'en',
    nativeLabel: 'English',
    englishLabel: 'English',
    shortLabel: 'EN',
    dir: 'ltr',
    intlLocale: 'en-US',
  },
  {
    code: 'ar',
    nativeLabel: 'العربية الفصحى',
    englishLabel: 'Arabic (Standard)',
    shortLabel: 'فصحى',
    dir: 'rtl',
    intlLocale: 'ar-SA-u-nu-latn',
  },
  {
    code: 'ar-EG',
    nativeLabel: 'مصري (العامية)',
    englishLabel: 'Egyptian Arabic',
    shortLabel: 'مصري',
    dir: 'rtl',
    intlLocale: 'ar-EG-u-nu-latn',
  },
] as const;

export function isAppLanguage(value: unknown): value is AppLanguage {
  return value === 'en' || value === 'ar' || value === 'ar-EG';
}

export function isRtlLanguage(lang: AppLanguage): boolean {
  return lang === 'ar' || lang === 'ar-EG';
}

export function getLanguageOption(lang: AppLanguage): LanguageOption {
  return LANGUAGE_OPTIONS.find((opt) => opt.code === lang) ?? LANGUAGE_OPTIONS[0];
}
