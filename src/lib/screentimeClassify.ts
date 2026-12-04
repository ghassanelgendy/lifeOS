import { classifyApp, type AppInput, type AppClassification } from '../../supabase/functions/_shared/appCategories.ts';
import type { ScreentimeAppStat } from '../types/schema';

export function classifyAppRows(
  rows: ScreentimeAppStat[],
  overrides: Record<string, string>,
  osCategories: Record<string, string> = {},
  fallback?: (i: AppInput) => AppClassification | null,
): ScreentimeAppStat[] {
  const cache = new Map<string, AppClassification>();
  return rows.map((row) => {
    const key = JSON.stringify([row.app_name, row.process_path, row.platform, row.category]);
    let result = cache.get(key);
    if (!result) {
      result = classifyApp(
        {
          appName: row.app_name,
          processPath: row.process_path,
          platform: row.platform,
          storedCategory: row.category,
          osCategory: row.process_path ? osCategories[row.process_path] : undefined,
        },
        overrides,
        fallback,
      );
      cache.set(key, result);
    }
    return {
      ...row,
      category: result.category,
      category_confidence: result.confidence,
      category_source: result.source,
    };
  });
}
