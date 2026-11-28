/**
 * Instant offline starter catalog of USDA-verified single ingredients & Egyptian staples.
 * Every entry has per-100g (or standard piece) macros so users can log or build composed
 * dishes like shakshuka, chicken rice bowls, and ful immediately — even offline.
 */

export interface FoodCatalogEntry {
  id: string;
  name: string;
  aliases?: string[];
  per_amount: number;
  unit: string;
  /** Grams per `per_amount` of `unit` (used for raw-weight math when building recipes). */
  grams_per_unit?: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: 'Starter' | 'USDA' | 'Open Food Facts';
  brand?: string;
  image_url?: string | null;
}

export const FOOD_STARTER_CATALOG: FoodCatalogEntry[] = [
  // Proteins & Dairy
  { id: 'starter-egg-piece', name: 'Whole Egg (large)', aliases: ['eggs', 'بيض'], per_amount: 1, unit: 'piece', grams_per_unit: 50, kcal: 72, protein_g: 6.3, carbs_g: 0.4, fat_g: 4.8, source: 'Starter', image_url: '/food/egg.jpg' },
  { id: 'starter-egg-100g', name: 'Egg, whole, raw', aliases: ['eggs', 'بيض'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 143, protein_g: 12.6, carbs_g: 0.7, fat_g: 9.5, source: 'Starter', image_url: '/food/egg.jpg' },
  { id: 'starter-egg-white', name: 'Egg White, raw', aliases: ['بياض بيض'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 52, protein_g: 10.9, carbs_g: 0.7, fat_g: 0.2, source: 'Starter', image_url: '/food/egg.jpg' },
  { id: 'starter-chicken-breast-raw', name: 'Chicken Breast, raw', aliases: ['صدور فراخ', 'فراخ'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 120, protein_g: 22.5, carbs_g: 0, fat_g: 2.6, source: 'Starter', image_url: '/food/chicken.png' },
  { id: 'starter-chicken-breast-cooked', name: 'Chicken Breast, grilled/cooked', aliases: ['صدور فراخ مشوية'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 165, protein_g: 31, carbs_g: 0, fat_g: 3.6, source: 'Starter', image_url: '/food/chicken.png' },
  { id: 'starter-chicken-thigh', name: 'Chicken Thigh, skinless, cooked', aliases: ['وراك فراخ'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 195, protein_g: 25, carbs_g: 0, fat_g: 10, source: 'Starter', image_url: '/food/chicken.png' },
  { id: 'starter-beef-lean', name: 'Beef, lean minced (90/10), raw', aliases: ['لحمة مفرومة', 'لحم'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 176, protein_g: 20, carbs_g: 0, fat_g: 10, source: 'Starter' },
  { id: 'starter-beef-liver', name: 'Beef Liver, raw', aliases: ['كبدة', 'كبدة بلدي'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 135, protein_g: 20.4, carbs_g: 3.9, fat_g: 3.6, source: 'Starter', image_url: '/food/liver.jpg' },
  { id: 'starter-tilapia', name: 'Tilapia Fish, cooked', aliases: ['سمك بلطي', 'بلطي'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 128, protein_g: 26.2, carbs_g: 0, fat_g: 2.7, source: 'Starter', image_url: '/food/tilapia.jpg' },
  { id: 'starter-tuna-water', name: 'Tuna, canned in water (drained)', aliases: ['تونة'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 116, protein_g: 25.5, carbs_g: 0, fat_g: 0.8, source: 'Starter' },
  { id: 'starter-salmon', name: 'Salmon, cooked', aliases: ['سلمون'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 208, protein_g: 20.4, carbs_g: 0, fat_g: 13.4, source: 'Starter' },
  { id: 'starter-quraish', name: 'Quraish Cheese (جبنة قريش)', aliases: ['cottage cheese', 'قريش', 'جبنة'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 98, protein_g: 11.1, carbs_g: 3.4, fat_g: 4.3, source: 'Starter', image_url: '/food/quraish.jpg' },
  { id: 'starter-greek-yogurt', name: 'Greek Yogurt (plain, 2%)', aliases: ['زبادي يوناني', 'زبادي'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 73, protein_g: 9.9, carbs_g: 3.9, fat_g: 1.9, source: 'Starter' },
  { id: 'starter-milk-semi', name: 'Milk, semi-skimmed (1.5%)', aliases: ['لبن', 'حليب'], per_amount: 100, unit: 'ml', grams_per_unit: 100, kcal: 47, protein_g: 3.4, carbs_g: 4.9, fat_g: 1.5, source: 'Starter' },
  { id: 'starter-whey', name: 'Whey Protein Powder', aliases: ['واي بروتين', 'protein'], per_amount: 30, unit: 'g', grams_per_unit: 30, kcal: 120, protein_g: 24, carbs_g: 3, fat_g: 1.5, source: 'Starter' },
  { id: 'starter-feta', name: 'Feta Cheese', aliases: ['جبنة فيتا'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 264, protein_g: 14.2, carbs_g: 4.1, fat_g: 21.3, source: 'Starter' },

  // Legumes & Egyptian Staples
  { id: 'starter-ful', name: 'Ful Medames (فول مدمس، سادة)', aliases: ['fava beans', 'فول'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 110, protein_g: 7.6, carbs_g: 19.7, fat_g: 0.4, source: 'Starter', image_url: '/food/ful.jpg' },
  { id: 'starter-lentils-cooked', name: 'Lentils, cooked (عدس)', aliases: ['عدس'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 116, protein_g: 9, carbs_g: 20.1, fat_g: 0.4, source: 'Starter', image_url: '/food/lentils.jpg' },
  { id: 'starter-lentils-dry', name: 'Red/Brown Lentils, dry', aliases: ['عدس ني'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 352, protein_g: 24.6, carbs_g: 63.4, fat_g: 1.1, source: 'Starter', image_url: '/food/lentils.jpg' },
  { id: 'starter-chickpeas-cooked', name: 'Chickpeas, cooked (حمص)', aliases: ['حمص'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 164, protein_g: 8.9, carbs_g: 27.4, fat_g: 2.6, source: 'Starter' },
  { id: 'starter-baladi-bread', name: 'Egyptian Baladi Bread (عيش بلدي)', aliases: ['عيش', 'خبز بلدي', 'pita'], per_amount: 1, unit: 'loaf', grams_per_unit: 90, kcal: 245, protein_g: 8.2, carbs_g: 49, fat_g: 1.2, source: 'Starter', image_url: '/food/bread.jpg' },

  // Grains & Carbs
  { id: 'starter-rice-cooked', name: 'White Rice, cooked', aliases: ['أرز', 'رز'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 130, protein_g: 2.7, carbs_g: 28.2, fat_g: 0.3, source: 'Starter', image_url: '/food/rice.jpg' },
  { id: 'starter-rice-dry', name: 'White Rice, dry/uncooked', aliases: ['رز ني'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 365, protein_g: 7.1, carbs_g: 80, fat_g: 0.7, source: 'Starter', image_url: '/food/rice.jpg' },
  { id: 'starter-oats', name: 'Rolled Oats, dry (شوفان)', aliases: ['شوفان', 'oatmeal'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 389, protein_g: 16.9, carbs_g: 66.3, fat_g: 6.9, source: 'Starter' },
  { id: 'starter-potato-raw', name: 'Potato, raw/boiled (بطاطس)', aliases: ['بطاطس'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 77, protein_g: 2, carbs_g: 17.5, fat_g: 0.1, source: 'Starter', image_url: '/food/potato.jpg' },
  { id: 'starter-sweet-potato', name: 'Sweet Potato (بطاطا)', aliases: ['بطاطا'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 86, protein_g: 1.6, carbs_g: 20.1, fat_g: 0.1, source: 'Starter', image_url: '/food/potato.jpg' },
  { id: 'starter-pasta-dry', name: 'Pasta, dry/uncooked (مكرونة)', aliases: ['مكرونة'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 371, protein_g: 13, carbs_g: 74.7, fat_g: 1.5, source: 'Starter' },
  { id: 'starter-pasta-cooked', name: 'Pasta, cooked', aliases: ['مكرونة مسلوقة'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 131, protein_g: 5, carbs_g: 25, fat_g: 1.1, source: 'Starter' },

  // Vegetables & Fruits (great for composed dishes like Shakshuka!)
  { id: 'starter-tomato', name: 'Tomatoes, raw (طماطم)', aliases: ['طماطم', 'tomato', 'shakshuka'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 18, protein_g: 0.9, carbs_g: 3.9, fat_g: 0.2, source: 'Starter' },
  { id: 'starter-tomato-paste', name: 'Tomato Paste (صلصة طماطم)', aliases: ['صلصة'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 82, protein_g: 4.3, carbs_g: 18.9, fat_g: 0.5, source: 'Starter' },
  { id: 'starter-onion', name: 'Onion, raw (بصل)', aliases: ['بصل'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 40, protein_g: 1.1, carbs_g: 9.3, fat_g: 0.1, source: 'Starter' },
  { id: 'starter-bell-pepper', name: 'Bell Pepper, raw (فلفل رومي)', aliases: ['فلفل'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 26, protein_g: 1, carbs_g: 6, fat_g: 0.3, source: 'Starter' },
  { id: 'starter-garlic', name: 'Garlic, raw (ثوم)', aliases: ['ثوم'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 149, protein_g: 6.4, carbs_g: 33.1, fat_g: 0.5, source: 'Starter' },
  { id: 'starter-salad', name: 'Mixed Green Salad (سلطة خضراء)', aliases: ['سلطة', 'cucumber', 'lettuce'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 20, protein_g: 1.2, carbs_g: 3.6, fat_g: 0.2, source: 'Starter', image_url: '/food/salad.jpg' },
  { id: 'starter-broccoli', name: 'Broccoli, raw/steamed', aliases: ['بروكلي'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 34, protein_g: 2.8, carbs_g: 6.6, fat_g: 0.4, source: 'Starter' },
  { id: 'starter-banana', name: 'Banana, medium (موز)', aliases: ['موز'], per_amount: 1, unit: 'piece', grams_per_unit: 118, kcal: 105, protein_g: 1.3, carbs_g: 27, fat_g: 0.4, source: 'Starter', image_url: '/food/banana.jpg' },
  { id: 'starter-banana-100g', name: 'Banana, raw', aliases: ['موز'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 89, protein_g: 1.1, carbs_g: 22.8, fat_g: 0.3, source: 'Starter', image_url: '/food/banana.jpg' },
  { id: 'starter-dates', name: 'Dates, Medjool/Dry (تمر)', aliases: ['تمر', 'بلح'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 277, protein_g: 1.8, carbs_g: 75, fat_g: 0.2, source: 'Starter' },
  { id: 'starter-apple', name: 'Apple, raw (تفاح)', aliases: ['تفاح'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 52, protein_g: 0.3, carbs_g: 13.8, fat_g: 0.2, source: 'Starter' },

  // Oils, Fats & Nuts
  { id: 'starter-olive-oil', name: 'Olive Oil (زيت زيتون)', aliases: ['زيت', 'oil'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 884, protein_g: 0, carbs_g: 0, fat_g: 100, source: 'Starter', image_url: '/food/oil.jpg' },
  { id: 'starter-olive-oil-tbsp', name: 'Olive Oil (1 tbsp / 14g)', aliases: ['معلقة زيت زيتون'], per_amount: 14, unit: 'g', grams_per_unit: 14, kcal: 124, protein_g: 0, carbs_g: 0, fat_g: 14, source: 'Starter', image_url: '/food/oil.jpg' },
  { id: 'starter-ghee', name: 'Ghee / Clarified Butter (سمنة بلدي)', aliases: ['سمنة', 'butter'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 900, protein_g: 0, carbs_g: 0, fat_g: 100, source: 'Starter' },
  { id: 'starter-tahini', name: 'Tahini (طحينة)', aliases: ['طحينة'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 595, protein_g: 17, carbs_g: 21.2, fat_g: 53.8, source: 'Starter' },
  { id: 'starter-peanuts', name: 'Peanuts, roasted (فول سوداني)', aliases: ['سوداني'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 567, protein_g: 25.8, carbs_g: 16.1, fat_g: 49.2, source: 'Starter', image_url: '/food/peanuts.jpg' },
  { id: 'starter-peanut-butter', name: 'Peanut Butter (زبدة فول سوداني)', aliases: ['زبدة سوداني'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 588, protein_g: 25.1, carbs_g: 20, fat_g: 50.4, source: 'Starter', image_url: '/food/peanuts.jpg' },
  { id: 'starter-almonds', name: 'Almonds, raw (لوز)', aliases: ['لوز'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 579, protein_g: 21.2, carbs_g: 21.6, fat_g: 49.9, source: 'Starter' },
  { id: 'starter-honey', name: 'Honey (عسل نحل)', aliases: ['عسل'], per_amount: 100, unit: 'g', grams_per_unit: 100, kcal: 304, protein_g: 0.3, carbs_g: 82.4, fat_g: 0, source: 'Starter' },
  { id: 'starter-coffee', name: 'Black Coffee (قهوة سادة)', aliases: ['قهوة'], per_amount: 1, unit: 'cup', grams_per_unit: 240, kcal: 2, protein_g: 0.3, carbs_g: 0, fat_g: 0, source: 'Starter', image_url: '/food/coffee.jpg' },
];

export function searchLocalFoodCatalog(query: string): FoodCatalogEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return FOOD_STARTER_CATALOG;
  return FOOD_STARTER_CATALOG.filter(
    (f) =>
      f.name.toLowerCase().includes(q) ||
      (f.aliases ?? []).some((a) => a.toLowerCase().includes(q))
  );
}
