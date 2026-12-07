import type { AppLanguage } from './i18n';
import { classifyApp } from '../../supabase/functions/_shared/appCategories.ts';

export function effectiveCategory(app: string, category?: string | null, pkg?: string | null): string {
  return classifyApp({ appName: app, processPath: pkg, storedCategory: category }).category;
}

const AR: Record<string, string> = {
  Social: 'تواصل اجتماعي',
  Communication: 'مراسلة',
  Entertainment: 'ترفيه',
  Productivity: 'إنتاجية',
  Development: 'برمجة',
  Utilities: 'أدوات',
  Media: 'صور وفيديو',
  Finance: 'مالية',
  Health: 'الصحة',
  System: 'النظام',
  Cloud: 'تخزين سحابي',
  Navigation: 'خرائط وتنقّل',
  Gaming: 'ألعاب',
  'Web Browsing': 'تصفّح الويب',
  Browsing: 'تصفّح الويب',
  'Web domains': 'مواقع',
  Shopping: 'تسوّق',
  Food: 'طعام وتوصيل',
  Education: 'تعليم',
  Religion: 'ديني',
  News: 'أخبار',
  Uncategorized: 'أخرى',
};

const AR_EG: Record<string, string> = {
  Social: 'سوشيال ميديا',
  Communication: 'مكالمات ورسايل',
  Entertainment: 'ترفيه',
  Productivity: 'شغل وإنتاجية',
  Development: 'برمجة',
  Utilities: 'أدوات',
  Media: 'صور وفيديو',
  Finance: 'فلوس وبنوك',
  Health: 'صحة ورياضة',
  System: 'السيستم',
  Cloud: 'تخزين أونلاين',
  Navigation: 'خرايط ومواصلات',
  Gaming: 'ألعاب',
  'Web Browsing': 'تصفّح النت',
  Browsing: 'تصفّح النت',
  'Web domains': 'مواقع',
  Shopping: 'شوبينج',
  Food: 'أكل ودليفري',
  Education: 'تعليم',
  Religion: 'ديني',
  News: 'أخبار',
  Uncategorized: 'حاجات تانية',
};

export const categoryLabel = (c: string, lang: AppLanguage): string => {
  if (lang === 'ar') return AR[c] ?? c;
  if (lang === 'ar-EG') return AR_EG[c] ?? c;
  return c === 'Uncategorized' ? 'Other' : c;
};
