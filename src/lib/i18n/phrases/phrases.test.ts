import { describe, expect, it } from 'vitest';
import { loadExtraPhrases, lookupExtraPhrase, registerPhrases } from '.';
import { translateUiPhrase } from '../phraseMap';

const sets = import.meta.glob<{ default: Record<string, [string, string]> }>('./*.json', { eager: true });

describe('extra phrases', () => {
  it('matches whole strings, templates and multi-word case differences', () => {
    registerPhrases({ 'Zzz test phrase': ['أ', 'ب'], 'Zzzword': ['ج', 'د'], 'Zzz moved {0} items to {1}': ['{1}: {0}', '{1}: {0}'] });
    expect(translateUiPhrase('  Zzz Test   Phrase ', 'ar')).toBe('  أ ');
    expect(translateUiPhrase('zzzword', 'ar')).toBeNull();
    expect(translateUiPhrase('Zzz moved 3 items to Zzzword', 'ar-EG')).toBe('د: 3');
    expect(translateUiPhrase('constructor', 'ar')).toBeNull();
  });

  it('every shipped entry has two Arabic translations with the same placeholders', async () => {
    await loadExtraPhrases();
    const bad: string[] = [];
    for (const [file, set] of Object.entries(sets)) {
      for (const [key, pair] of Object.entries(set.default)) {
        const slots = (s: string) => (s.match(/\{\d\}/g) ?? []).sort().join();
        if (!Array.isArray(pair) || pair.length !== 2 || pair.some((v) => typeof v !== 'string' || !v.trim() || slots(v) !== slots(key))) {
          bad.push(`${file}: ${key}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('templates and user text', () => {
  it('carry free text only into labels, and prefer the most specific wording', () => {
    registerPhrases({
      'Shred {0}': ['مزق {0}', 'مزق {0}'],
      'Shred folder {0}': ['مزق المجلد {0}', 'مزق المجلد {0}'],
    });
    expect(lookupExtraPhrase('Shred my letters', 'ar')).toBeNull();
    expect(lookupExtraPhrase('Shred 12', 'ar')).toBe('مزق 12');
    expect(lookupExtraPhrase('Shred folder Taxes', 'ar', true)).toBe('مزق المجلد Taxes');
  });

  it('translates what toasts say, with their buttons', async () => {
    await loadExtraPhrases();
    for (const text of ['Undo', 'Retry', 'Updated 2 transactions', 'Could not remember this choice', 'Could not start']) {
      expect(translateUiPhrase(text, 'ar-EG'), text).not.toBeNull();
    }
  });
});
