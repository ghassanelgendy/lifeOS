import { describe, expect, it } from 'vitest';
import type { CheckerEvent } from '@tilawa/core';
import {
  compareWordRef,
  formatTilawaErrorClass,
  formatTilawaFailure,
  formatTrackerState,
  isSameWord,
  isWordBeforeOrEqual,
  mergeCheckerEvent,
  splitAyahWords,
} from './tilawaRecitation';

describe('tilawaRecitation helpers', () => {
  it('splits Uthmani ayah text into 1-based word tokens and attaches standalone waqf signs', () => {
    const tokens = splitAyahWords('ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ');
    expect(tokens.map((t) => t.index)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(tokens[3].text).toContain('ۛ');
    expect(tokens[4].text).toContain('ۛ');
  });

  it('compares WordRef positions chronologically across surah, ayah, and word', () => {
    const a = { surah: 1, ayah: 1, word: 2 };
    const b = { surah: 1, ayah: 1, word: 4 };
    const c = { surah: 1, ayah: 2, word: 1 };
    expect(compareWordRef(a, b)).toBeLessThan(0);
    expect(compareWordRef(b, c)).toBeLessThan(0);
    expect(isSameWord(a, { surah: 1, ayah: 1, word: 2 })).toBe(true);
    expect(isWordBeforeOrEqual(a, b)).toBe(true);
    expect(isWordBeforeOrEqual(c, b)).toBe(false);
  });

  it('merges checker events by id so suspected mistakes transition cleanly to confirmed or resolved', () => {
    const suspected: CheckerEvent = {
      type: 'checker',
      v: 1,
      id: 'err-1',
      timeMs: 1200,
      state: 'suspected',
      errorClass: 'wrong_word',
      location: { surah: 1, ayah: 2, word: 3 },
      confidence: 0.72,
    };
    const confirmed: CheckerEvent = {
      ...suspected,
      state: 'confirmed',
      timeMs: 2800,
      confidence: 0.91,
    };
    const second: CheckerEvent = {
      type: 'checker',
      v: 1,
      id: 'err-2',
      timeMs: 4000,
      state: 'confirmed',
      errorClass: 'omitted_word',
      location: { surah: 1, ayah: 3, word: 1 },
      confidence: 0.85,
    };

    let list = mergeCheckerEvent([], suspected);
    expect(list).toHaveLength(1);
    expect(list[0].state).toBe('suspected');

    list = mergeCheckerEvent(list, confirmed);
    expect(list).toHaveLength(1);
    expect(list[0].state).toBe('confirmed');
    expect(list[0].confidence).toBe(0.91);

    list = mergeCheckerEvent(list, second);
    expect(list).toHaveLength(2);
    expect(list[1].errorClass).toBe('omitted_word');
  });

  it('formats error classes and tracker states in en, ar, and ar-EG', () => {
    expect(formatTilawaErrorClass('wrong_word', 'en')).toBe('Wrong word');
    expect(formatTilawaErrorClass('wrong_word', 'ar')).toBe('كلمة خاطئة');
    expect(formatTilawaErrorClass('wrong_word', 'ar-EG')).toBe('كلمة غلط');
    expect(formatTilawaErrorClass('skipped_passage', 'ar-EG')).toBe('عدّيت جزء');
    expect(formatTrackerState('locked', 'ar-EG')).toBe('ماشي معاك كلمة بكلمة');
  });

  it('formats microphone denial errors cleanly in Arabic and English', () => {
    const denied = Object.assign(new Error('denied'), { name: 'MicrophoneError', reason: 'denied' });
    expect(formatTilawaFailure(denied, 'en')).toContain('Microphone access was denied');
    expect(formatTilawaFailure(denied, 'ar-EG')).toContain('صلاحية المايكروفون');
  });
});
