import { describe, it, expect } from 'vitest';
import { classifyAppRows } from './screentimeClassify';
import type { ScreentimeAppStat } from '../types/schema';

function makeRow(overrides: Partial<ScreentimeAppStat> = {}): ScreentimeAppStat {
  return {
    id: 'stat-1',
    date: '2026-04-01',
    source: 'mobile',
    platform: 'android',
    app_name: 'Unknown App',
    category: null,
    process_path: null,
    total_time_seconds: 600,
    session_count: 3,
    created_at: '2026-04-01T00:00:00.000Z',
    updated_at: '2026-04-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('classifyAppRows', () => {
  it('reclassifies TikTok from Entertainment to Social with curated source without mutating input', () => {
    const input = makeRow({ app_name: 'TikTok', category: 'Entertainment' });
    const [result] = classifyAppRows([input], {});

    expect(result).not.toBe(input);
    expect(result.category).toBe('Social');
    expect(result.category_source).toBe('curated');
    expect(result.category_confidence).toBeGreaterThan(0);
    expect(input.category).toBe('Entertainment');
    expect(input.category_source).toBeUndefined();
    expect(input.category_confidence).toBeUndefined();
  });

  it('classifies an Android package by process_path even with a localized app_name', () => {
    const input = makeRow({
      app_name: 'ميديا',
      process_path: 'com.instagram.android',
      platform: 'android',
    });
    const [result] = classifyAppRows([input], {});

    expect(result.category).toBe('Social');
    expect(result.category_source).toBe('curated');
  });

  it('applies user overrides by normalized name key', () => {
    const input = makeRow({ app_name: 'YouTube', category: 'Entertainment' });
    const [result] = classifyAppRows([input], { 'name:youtube': 'Education' });

    expect(result.category).toBe('Education');
    expect(result.category_source).toBe('override');
    expect(result.category_confidence).toBe(1);
  });

  it('applies osCategories looked up by process_path', () => {
    const input = makeRow({
      app_name: 'Mystery App',
      process_path: 'com.x.y',
      platform: 'android',
    });
    const [result] = classifyAppRows([input], {}, { 'com.x.y': 'game' });

    expect(result.category).toBe('Gaming');
    expect(result.category_source).toBe('os');
  });
});
