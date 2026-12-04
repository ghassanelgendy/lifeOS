/**
 * A cautious guess from the name, for foods the app cannot match to its own list.
 * It can raise a false alarm; silence never means a food is safe, so the screen says so.
 */
import type { Allergen } from '../data/foodDb';

const ENGLISH: Record<Allergen, RegExp> = {
  dairy: /\b(milk|cheese|yogh?urt|butter|buttermilk|cream|ghee|whey|casein|labneh|kefir|paneer)\b/,
  egg: /\b(eggs?|omelet(te)?|mayonnaise|mayo)\b/,
  fish: /\b(fish|tuna|salmon|sardines?|mackerel|tilapia|anchov(y|ies)|herring|mullet|cod)\b/,
  shellfish: /\b(shrimps?|prawns?|crabs?|lobster|mussels?|calamari|squid|cuttlefish|oysters?|shellfish)\b/,
  nuts: /\b(nuts?|almonds?|walnuts?|cashews?|pistachios?|hazelnuts?|pecans?|praline|nutella)\b/,
  peanut: /\bpeanuts?\b/,
  gluten: /\b(wheat|bread|pasta|flour|barley|rye|bulgur|couscous|oats?|oatmeal|biscuits?|cakes?|crackers?|croissant|toast|noodles?|semolina|pita|macaroni|pizza|sandwich|burger)\b/,
  redmeat: /\b(beef|lamb|veal|mutton|steak|kofta|kebab|meat|sausages?|pastrami)\b/,
  soy: /\b(soy|soya|tofu|edamame)\b/,
  sesame: /\b(sesame|tahini|halawa|halva|hummus)\b/,
};

/** Whole Arabic words only: بيضا (white) must not read as بيض (egg). */
const ARABIC: Record<Allergen, string[]> = {
  dairy: ['لبن', 'حليب', 'جبن', 'جبنة', 'جبنه', 'زبادي', 'زبدة', 'زبده', 'قشطة', 'قشطه', 'سمن', 'سمنة', 'سمنه', 'لبنة', 'لبنه', 'كريمة', 'كريمه', 'واي'],
  egg: ['بيض', 'بيضة', 'بيضه', 'مايونيز', 'اومليت', 'أومليت'],
  fish: ['سمك', 'سمكة', 'أسماك', 'اسماك', 'تونة', 'تونه', 'سلمون', 'سردين', 'رنجة', 'رنجه', 'بلطي', 'بوري', 'فسيخ', 'ماكريل'],
  shellfish: ['جمبري', 'روبيان', 'كابوريا', 'استاكوزا', 'سبيط', 'كاليماري'],
  nuts: ['مكسرات', 'لوز', 'كاجو', 'فستق', 'بندق', 'نوتيلا', 'جمل'],
  peanut: ['سوداني'],
  gluten: ['قمح', 'عيش', 'خبز', 'مكرونة', 'مكرونه', 'معكرونة', 'دقيق', 'برغل', 'كسكسي', 'شعير', 'شوفان', 'بسكويت', 'كيك', 'توست', 'فطير', 'بيتزا', 'سميط', 'كشري'],
  redmeat: ['لحم', 'لحمة', 'لحمه', 'كفتة', 'كفته', 'ضاني', 'بتلو', 'كباب', 'سجق', 'بسطرمة', 'بسطرمه'],
  soy: ['صويا', 'توفو'],
  sesame: ['سمسم', 'طحينة', 'طحينه', 'حلاوة', 'حلاوه'],
};

export function guessAllergens(name: string): Allergen[] {
  const lower = name.toLowerCase();
  // Not dairy, although the word says butter.
  const english = lower.replace(/\b(peanut|cocoa|shea) butter\b/g, '$1');
  const words = new Set(
    (lower.match(/[ء-ي]+/g) ?? []).flatMap((w) => [w, w.replace(/^(و|ب)?ال/, ''), w.replace(/^[وب]/, '')]),
  );
  if (/زبد[ةه] (ال)?(فول )?(ال)?سوداني/.test(lower)) {
    words.delete('زبدة');
    words.delete('زبده');
  }
  return (Object.keys(ENGLISH) as Allergen[]).filter(
    (a) => ENGLISH[a].test(english) || ARABIC[a].some((w) => words.has(w)),
  );
}
