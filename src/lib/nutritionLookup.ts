/**
 * Live nutrition facts lookup powered by:
 * 1. Built-in instant USDA-verified starter & Egyptian staples catalog (works offline).
 * 2. USDA FoodData Central API (raw & generic single ingredients per 100g).
 * 3. Open Food Facts API (packaged/branded products & barcodes, no key required).
 */
import { searchLocalFoodCatalog, type FoodCatalogEntry } from '../data/foodCatalog';

export type NutritionSource = 'all' | 'starter' | 'usda' | 'off';

const round1 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 10) / 10;

interface UsdaNutrient {
  nutrientId?: number;
  nutrientNumber?: string;
  unitName?: string;
  value?: number;
}

interface UsdaFoodItem {
  fdcId: number;
  description?: string;
  brandOwner?: string;
  brandName?: string;
  dataType?: string;
  foodNutrients?: UsdaNutrient[];
}

export function parseUsdaSearchResponse(payload: { foods?: UsdaFoodItem[] }): FoodCatalogEntry[] {
  const list = payload?.foods ?? [];
  const results: FoodCatalogEntry[] = [];

  for (const item of list) {
    const name = item.description?.trim();
    if (!name) continue;
    const nutrients = item.foodNutrients ?? [];
    const pick = (ids: number[], numbers: string[], unitFilter?: string) => {
      const hit = nutrients.find(
        (n) =>
          (n.nutrientId != null && ids.includes(n.nutrientId)) ||
          (n.nutrientNumber != null &&
            numbers.includes(String(n.nutrientNumber)) &&
            (!unitFilter || n.unitName?.toUpperCase() === unitFilter))
      );
      return hit?.value ?? 0;
    };

    const kcal = round1(pick([1008, 2047, 2048], ['208', '957', '958'], 'KCAL'));
    const protein_g = round1(pick([1003], ['203']));
    const carbs_g = round1(pick([1005], ['205']));
    const fat_g = round1(pick([1004], ['204']));
    if (kcal === 0 && protein_g === 0 && carbs_g === 0 && fat_g === 0) continue;

    const brand = item.brandName?.trim() || item.brandOwner?.trim() || undefined;
    results.push({
      id: `usda-${item.fdcId}`,
      name: formatFoodName(name),
      per_amount: 100,
      unit: 'g',
      grams_per_unit: 100,
      kcal,
      protein_g,
      carbs_g,
      fat_g,
      source: 'USDA',
      brand,
    });
  }

  return results;
}

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  product_name_ar?: string;
  brands?: string;
  image_small_url?: string;
  nutriments?: Record<string, unknown>;
}

export function parseOpenFoodFactsResponse(payload: { products?: OffProduct[]; product?: OffProduct }): FoodCatalogEntry[] {
  const list = payload?.products ?? (payload?.product ? [payload.product] : []);
  const results: FoodCatalogEntry[] = [];

  for (const p of list) {
    const rawName = p.product_name || p.product_name_en || p.product_name_ar;
    const name = rawName?.trim();
    if (!name) continue;
    const nut = p.nutriments ?? {};
    const num = (k: string) => {
      const v = Number(nut[k]);
      return Number.isFinite(v) && v >= 0 ? v : 0;
    };
    const kcal = round1(num('energy-kcal_100g') || (num('energy-kj_100g') > 0 ? num('energy-kj_100g') / 4.184 : 0));
    const protein_g = round1(num('proteins_100g'));
    const carbs_g = round1(num('carbohydrates_100g'));
    const fat_g = round1(num('fat_100g'));
    if (kcal === 0 && protein_g === 0 && carbs_g === 0 && fat_g === 0) continue;

    results.push({
      id: `off-${p.code || name}`,
      name,
      per_amount: 100,
      unit: 'g',
      grams_per_unit: 100,
      kcal,
      protein_g,
      carbs_g,
      fat_g,
      source: 'Open Food Facts',
      brand: p.brands?.split(',')[0]?.trim() || undefined,
      image_url: p.image_small_url || null,
    });
  }

  return results;
}

function formatFoodName(raw: string): string {
  // USDA Foundation/SR Legacy names are often ALL CAPS; make them readable.
  if (raw === raw.toUpperCase() && raw.length > 4) {
    return raw.charAt(0) + raw.slice(1).toLowerCase();
  }
  return raw;
}

export async function searchUsdaFoods(query: string, signal?: AbortSignal): Promise<FoodCatalogEntry[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const apiKey = (import.meta.env?.VITE_USDA_FDC_API_KEY as string | undefined) || 'DEMO_KEY';
  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('query', q);
  url.searchParams.set('pageSize', '12');
  url.searchParams.set('dataType', 'Foundation,SR Legacy,Survey (FNDDS)');

  const res = await fetch(url.toString(), { signal });
  if (!res.ok) throw new Error(`USDA lookup failed (${res.status})`);
  const json = await res.json();
  return parseUsdaSearchResponse(json);
}

export async function searchOpenFoodFacts(query: string, signal?: AbortSignal): Promise<FoodCatalogEntry[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  // Direct barcode lookup when the user enters an 8–14 digit EAN/UPC barcode
  if (/^\d{8,14}$/.test(q)) {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${q}.json?fields=code,product_name,product_name_en,product_name_ar,brands,image_small_url,nutriments`,
      { signal }
    );
    if (!res.ok) return [];
    const json = await res.json();
    return json?.status === 1 ? parseOpenFoodFactsResponse(json) : [];
  }

  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  url.searchParams.set('search_terms', q);
  url.searchParams.set('search_simple', '1');
  url.searchParams.set('action', 'process');
  url.searchParams.set('json', '1');
  url.searchParams.set('page_size', '12');
  url.searchParams.set('fields', 'code,product_name,product_name_en,product_name_ar,brands,image_small_url,nutriments');

  const res = await fetch(url.toString(), { signal });
  if (!res.ok) throw new Error(`Open Food Facts lookup failed (${res.status})`);
  const json = await res.json();
  return parseOpenFoodFactsResponse(json);
}

export interface NutritionSearchResult {
  items: FoodCatalogEntry[];
  remoteError?: string;
}

/** Search local staples + optional live USDA FoodData Central & Open Food Facts databases. */
export async function searchNutrition(
  query: string,
  source: NutritionSource = 'all',
  signal?: AbortSignal
): Promise<NutritionSearchResult> {
  const local = source === 'all' || source === 'starter' ? searchLocalFoodCatalog(query) : [];
  const q = query.trim();
  if (q.length < 2 || source === 'starter') {
    return { items: local };
  }

  const tasks: Promise<FoodCatalogEntry[]>[] = [];
  if (source === 'all' || source === 'usda') {
    tasks.push(searchUsdaFoods(q, signal));
  }
  if (source === 'all' || source === 'off') {
    tasks.push(searchOpenFoodFacts(q, signal));
  }

  const settled = await Promise.allSettled(tasks);
  const remote: FoodCatalogEntry[] = [];
  let hadError = false;
  for (const r of settled) {
    if (r.status === 'fulfilled') remote.push(...r.value);
    else if (!signal?.aborted) hadError = true;
  }

  return {
    items: [...local, ...remote],
    remoteError:
      hadError && remote.length === 0
        ? 'Online nutrition databases could not be reached. Showing offline starter foods.'
        : undefined,
  };
}
