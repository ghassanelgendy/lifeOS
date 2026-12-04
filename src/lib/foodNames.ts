/** Arabic names for the foods the app ships. A name the user typed is never replaced. */
import { FOOD_POOL, type PoolFood } from '../data/foodDb';
import type { AppLanguage } from './i18n';

const UNITS: Record<string, string> = { g: 'جم', ml: 'مل', piece: 'قطعة', loaf: 'رغيف', cup: 'كوب', serving: 'حصة' };

const byName = new Map<string, PoolFood>(FOOD_POOL.map((f) => [f.name.toLowerCase(), f]));

/** The shipped food saved under this name, with or without its "(USDA)" or "(Starter)" suffix. */
const shipped = (name: string) =>
  byName.get(name.trim().toLowerCase()) ??
  byName.get(name.trim().toLowerCase().replace(/\s+\((?:usda|starter)\)(?:\s+\d+)?$/, ''));

export function portionText(amount: number, unit: string, name: string, lang: AppLanguage): string {
  const nameAr = lang === 'en' ? undefined : shipped(name)?.nameAr;
  return nameAr ? `${amount} ${UNITS[unit] ?? unit} ${nameAr}` : `${amount} ${unit} ${name}`;
}

export const foodName = (name: string, lang: AppLanguage): string =>
  (lang === 'en' ? undefined : shipped(name)?.nameAr) ?? name;

export const unitName = (unit: string, lang: AppLanguage): string => (lang === 'en' ? unit : UNITS[unit] ?? unit);
