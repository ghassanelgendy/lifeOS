import type { AppLanguage } from './i18n';
const TIKTOK = ['tiktok','tiktok lite','com.zhiliaoapp.musically','com.ss.android.ugc.trill','com.zhiliaoapp.musically.go'];
export function effectiveCategory(app: string, category?: string | null, pkg?: string | null): string {
  if ([app, pkg].some((v) => v && TIKTOK.includes(v.trim().toLowerCase()))) return 'Social';
  return category?.trim() || 'Uncategorized';
}
const AR: Record<string, string> = { Entertainment: 'ترفيه', Social: 'تواصل اجتماعي', Communication: 'مراسلة',
  Productivity: 'إنتاجية', Development: 'برمجة', Utilities: 'أدوات', Media: 'صور وفيديو', Finance: 'مالية', Health: 'صحة',
  System: 'النظام', Cloud: 'تخزين سحابي', Navigation: 'خرائط', Gaming: 'ألعاب', Uncategorized: 'غير مصنّف',
  'Web Browsing': 'تصفح', Browsing: 'تصفح', 'Web domains': 'مواقع' };
export const categoryLabel = (c: string, lang: AppLanguage) => (lang === 'en' ? c : AR[c] ?? c);
