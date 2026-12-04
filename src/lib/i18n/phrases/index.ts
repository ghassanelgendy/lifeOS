/**
 * Large UI translation sets, one JSON file per area: `{ "English text": ["MSA", "Egyptian"] }`.
 * A key may hold placeholders (`"{0} of {1} done"`) for strings built at runtime.
 * Loaded only when the app is not in English.
 */
import { translateDateText } from '../dateText';
import type { AppLanguage } from '../types';

type Pair = [string, string];
type Template = { regex: RegExp; order: number[]; pair: Pair; weight: number };

const modules = import.meta.glob<{ default: Record<string, Pair> }>('./*.json');

const exact = new Map<string, Pair>();
const folded = new Map<string, Pair>();
const templates: Template[] = [];
let loading: Promise<void> | null = null;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function registerPhrases(set: Record<string, Pair>): void {
  for (const [key, pair] of Object.entries(set)) {
    if (/\{\d\}/.test(key)) {
      // Too little fixed wording would match things the user typed.
      if (key.replace(/\{\d\}/g, '').replace(/[^A-Za-z]/g, '').length < 4) continue;
      const parts = key.split(/\{(\d)\}/);
      const order: number[] = [];
      const source = parts
        .map((part, i) => {
          if (i % 2 === 0) return escape(part);
          order.push(Number(part));
          return '(.+?)';
        })
        .join('');
      const weight = key.replace(/\{\d\}/g, '').length;
      templates.push({ regex: new RegExp(`^${source}$`), order, pair, weight });
      continue;
    }
    exact.set(key, pair);
    // Single words are matched only as written: "workout" may well be the user's own habit.
    if (key.includes(' ')) folded.set(key.toLowerCase(), pair);
  }
  // The most specific wording wins: "Delete list {0}" before "Delete {0}".
  templates.sort((a, b) => b.weight - a.weight);
}

export function loadExtraPhrases(): Promise<void> {
  loading ??= Promise.all(Object.values(modules).map((load) => load())).then((sets) => {
    for (const set of sets) registerPhrases(set.default);
  });
  return loading;
}

const pick = (pair: Pair, lang: AppLanguage) => (lang === 'ar-EG' ? pair[1] : pair[0]);

/** Counts, amounts and measures: safe to carry into a translated sentence. */
const MEASURE = /^(?=.*\d)(?:[\d\s.,:;%+\-–/×()]|\b(?:kg|g|ml|kcal|km|min|h|m|s|x|EGP|USD)\b)+$/i;

export function lookupExtraPhrase(text: string, lang: AppLanguage, freeCaptures = false): string | null {
  const pair = exact.get(text) ?? (text.includes(' ') ? folded.get(text.toLowerCase()) : undefined);
  if (pair) return pick(pair, lang);
  for (const t of templates) {
    const match = t.regex.exec(text);
    if (!match) continue;
    // In page text a free capture is likely the user's own sentence ("Delete old files").
    const safe = (v: string) => MEASURE.test(v) || exact.has(v) || translateDateText(v) !== null;
    if (!freeCaptures && !match.slice(1).every(safe)) continue;
    return t.order.reduce((out, n, i) => {
      const value = match[i + 1];
      const known = exact.get(value);
      return out.replace(`{${n}}`, () => (known ? pick(known, lang) : value));
    }, pick(t.pair, lang));
  }
  return null;
}
