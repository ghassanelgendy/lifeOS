import type { SmsIngestResult } from './ingest';

/** One status line for an import run; null means it couldn't run now (offline). */
export function describeSmsImport(result: SmsIngestResult | null): string {
  if (!result) return 'You are offline. The messages are imported when you reopen the app online.';
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const parts = [`Added ${plural(result.imported, 'transaction')}`];
  if (result.duplicates > 0) parts.push(`${plural(result.duplicates, 'duplicate')} skipped`);
  if (result.foreign > 0) parts.push(`${plural(result.foreign, 'foreign-currency message')} to add by hand`);
  return `${parts.join(' · ')}.`;
}
