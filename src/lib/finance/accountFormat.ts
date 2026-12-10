/**
 * One spelling for a card or account number. Banks write the same number as "0050", "***50",
 * "****0050" or "0050/**7893"; everything is shown and stored as "****dddd" (joined by "/" when a
 * message names two numbers). Mobile numbers (wallet top-ups) are not masked.
 */
const MOBILE = /^(?:0020|20)?0?1[0125]\d{8}$/;

export function normalizeAccountLabel(raw: string | null | undefined): string | undefined {
  const text = (raw ?? '').trim();
  if (!text) return undefined;
  const parts = text
    .split('/')
    .map((part) => part.replace(/\D/g, ''))
    .filter(Boolean);
  if (parts.length === 0) return text;
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const digits of parts) {
    const label = MOBILE.test(digits) ? digits : `****${digits.slice(-4).padStart(4, '0')}`;
    if (!seen.has(label)) {
      seen.add(label);
      labels.push(label);
    }
  }
  return labels.join('/');
}

/** "****0050" → "0050": the digits the ledger groups an account by. */
export const accountDigits = (label: string) => label.replace(/\D/g, '').slice(-4);
