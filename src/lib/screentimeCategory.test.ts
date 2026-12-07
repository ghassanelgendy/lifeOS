import { describe, it, expect } from 'vitest';
import { effectiveCategory, categoryLabel } from './screentimeCategory';
import { mergeOverrideMaps } from '../stores/useUIStore';
import { parsePersistedUiFromRemote } from './userAppSettings';

describe('screentimeCategory', () => {
  describe('effectiveCategory', () => {
    it('maps TikTok by app name to Social', () => {
      expect(effectiveCategory('TikTok', 'Entertainment')).toBe('Social');
      expect(effectiveCategory('tiktok', 'Entertainment')).toBe('Social');
      expect(effectiveCategory('  TikTok Lite  ', 'Entertainment')).toBe('Social');
      expect(effectiveCategory('com.zhiliaoapp.musically', 'Entertainment')).toBe('Social');
      expect(effectiveCategory('com.ss.android.ugc.trill', 'Entertainment')).toBe('Social');
      expect(effectiveCategory('com.zhiliaoapp.musically.go', 'Entertainment')).toBe('Social');
    });

    it('maps TikTok by package name to Social', () => {
      expect(effectiveCategory('Short Video', 'Entertainment', 'com.zhiliaoapp.musically')).toBe('Social');
      expect(effectiveCategory('Short Video', 'Entertainment', 'com.ss.android.ugc.trill')).toBe('Social');
      expect(effectiveCategory('Short Video', 'Entertainment', 'com.zhiliaoapp.musically.go')).toBe('Social');
    });

    it('leaves other Entertainment apps unchanged', () => {
      expect(effectiveCategory('YouTube', 'Entertainment')).toBe('Entertainment');
      expect(effectiveCategory('Netflix', 'Entertainment', 'com.netflix.mediaclient')).toBe('Entertainment');
      expect(effectiveCategory('Spotify', 'Entertainment')).toBe('Entertainment');
    });

    it('falls back to Uncategorized when category is missing or blank', () => {
      expect(effectiveCategory('Unknown App', null)).toBe('Uncategorized');
      expect(effectiveCategory('Unknown App', '   ')).toBe('Uncategorized');
      expect(effectiveCategory('Unknown App')).toBe('Uncategorized');
    });
  });

  describe('categoryLabel', () => {
    it('translates Entertainment to Arabic in ar-EG and ar', () => {
      expect(categoryLabel('Entertainment', 'ar-EG')).toBe('ترفيه');
      expect(categoryLabel('Entertainment', 'ar')).toBe('ترفيه');
      expect(categoryLabel('Social', 'ar-EG')).toBe('سوشيال ميديا');
      expect(categoryLabel('Social', 'ar')).toBe('تواصل اجتماعي');
    });

    it('returns raw category name for English and unknown categories', () => {
      expect(categoryLabel('Entertainment', 'en')).toBe('Entertainment');
      expect(categoryLabel('Social', 'en')).toBe('Social');
      expect(categoryLabel('Uncategorized', 'en')).toBe('Other');
      expect(categoryLabel('CustomCategory', 'ar-EG')).toBe('CustomCategory');
    });
  });

  describe('mergeOverrideMaps', () => {
    it('keeps a local-only key and lets remote win including empty string', () => {
      expect(
        mergeOverrideMaps(
          { localOnly: 'Social', shared: 'Gaming', resetMe: 'Entertainment' },
          { shared: 'Productivity', resetMe: '', remoteOnly: 'Finance' },
        ),
      ).toEqual({
        localOnly: 'Social',
        shared: 'Productivity',
        resetMe: '',
        remoteOnly: 'Finance',
      });
    });
  });

  describe('parsePersistedUiFromRemote', () => {
    it('keeps only string entries in appCategoryOverrides including empty string', () => {
      const patch = parsePersistedUiFromRemote({
        appCategoryOverrides: { a: 'Social', b: 3, c: '' },
      });
      expect(patch?.appCategoryOverrides).toEqual({ a: 'Social', c: '' });
    });
  });
});
