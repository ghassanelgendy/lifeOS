import { useCallback } from 'react';
import { useUIStore } from '../../stores/useUIStore';
import { DICTIONARIES, EN_MESSAGES, type MessageKey } from './dictionaries';
import { translateUiPhrase } from './phraseMap';
import {
  getLanguageOption,
  isAppLanguage,
  isRtlLanguage,
  LANGUAGE_OPTIONS,
  type AppLanguage,
} from './types';

export { LANGUAGE_OPTIONS, getLanguageOption, isAppLanguage, isRtlLanguage };
export type { AppLanguage, MessageKey };
export { translateUiPhrase };

const PUBLIC_LANG_STORAGE_KEY = 'lifeos.publicLang';

/** Interpolate `{var}` placeholders into a translated template string. */
function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  );
}

/** Look up a typed message key with fallback chain `ar-EG` -> `ar` -> `en`. */
export function translateKey(
  lang: AppLanguage,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const dict = DICTIONARIES[lang];
  const raw = dict?.[key] ?? DICTIONARIES.ar[key] ?? EN_MESSAGES[key] ?? key;
  return interpolate(raw, vars);
}

/** Apply `<html lang="..." dir="...">` and mirror into `lifeos.publicLang`. */
export function syncDocumentLanguage(lang: AppLanguage): void {
  if (typeof document !== 'undefined') {
    const rtl = isRtlLanguage(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-lang', lang);
  }
  try {
    localStorage.setItem(PUBLIC_LANG_STORAGE_KEY, lang);
  } catch {
    // storage unavailable
  }
}

/** App-wide i18n hook backed by `useUIStore.language` (synced across devices). */
export function useI18n() {
  const lang = useUIStore((s) => s.language);
  const setLanguage = useUIStore((s) => s.setLanguage);
  const isRtl = isRtlLanguage(lang);
  const option = getLanguageOption(lang);

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => translateKey(lang, key, vars),
    [lang],
  );

  const translateText = useCallback(
    (english: string) => translateUiPhrase(english, lang) ?? english,
    [lang],
  );

  const formatDate = useCallback(
    (date: Date, options?: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(option.intlLocale, options).format(date),
    [option.intlLocale],
  );

  const formatNumber = useCallback(
    (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(option.intlLocale, options).format(value),
    [option.intlLocale],
  );

  return {
    lang,
    setLang: setLanguage,
    isRtl,
    dir: option.dir,
    intlLocale: option.intlLocale,
    t,
    translateText,
    formatDate,
    formatNumber,
  };
}
