/**
 * Text → hashed features for the on-device SMS model. Training (scripts/sms-model/) and inference
 * import this same file, so changing anything here requires retraining the weights.
 */

export const BUCKETS = 4096;

export interface Token {
  /** Normalised form used for features. Numbers become shapes such as `#4` or `#d`. */
  norm: string;
  start: number;
  end: number;
}

const ARABIC_DIGITS = /[٠-٩۰-۹]/g;

export function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .replace(ARABIC_DIGITS, (d) => String(d.charCodeAt(0) & 0xf))
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ىی]/g, 'ي');
}

const TOKEN = /[0-9٠-٩۰-۹]+(?:[.,٫٬][0-9٠-٩۰-۹]+)*|[A-Za-z]+|[ء-ٰٟ-ۓ]+|[^\s]/g;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const m of text.matchAll(TOKEN)) {
    let norm = normalizeWord(m[0]);
    if (/^\d/.test(norm)) {
      norm = /[.,٫٬]/.test(norm) ? '#d' : `#${Math.min(norm.length, 12)}`;
    }
    tokens.push({ norm, start: m.index, end: m.index + m[0].length });
  }
  return tokens;
}

/** FNV-1a. */
function bucket(feature: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < feature.length; i++) {
    h ^= feature.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % BUCKETS;
}

function trigrams(word: string, prefix: string, out: string[]): void {
  const padded = `<${word}>`;
  for (let i = 0; i + 3 <= padded.length; i++) out.push(prefix + padded.slice(i, i + 3));
}

/** Features of a whole message, including its sender ID. */
export function messageFeatures(sender: string, tokens: Token[]): number[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i].norm;
    out.push(`w:${w}`, `b:${i ? tokens[i - 1].norm : '^'} ${w}`);
    if (w.length > 3 && w[0] !== '#') trigrams(w, 'c:', out);
  }
  const s = normalizeWord(sender || '').replace(/[^a-z0-9ء-ۓ]/g, '');
  const from = /^\d{8,}$/.test(s) ? '<phone>' : s;
  // Repeated so the sender is not drowned out by a long body.
  for (let i = 0; i < 3; i++) out.push(`s${i}:${from}`);
  trigrams(from, 'sc:', out);
  return [...new Set(out.map(bucket))];
}

/** Features of one token in its context, for the field tagger. */
export function tokenFeatures(tokens: Token[], i: number): number[] {
  const at = (j: number) => (j < 0 ? '^' : j >= tokens.length ? '$' : tokens[j].norm);
  const out = [`t:${at(i)}`, `pp:${at(i - 2)} ${at(i - 1)}`, `nn:${at(i + 1)} ${at(i + 2)}`, `pn:${at(i - 1)} ${at(i + 1)}`];
  for (let d = 1; d <= 4; d++) out.push(`p${d}:${at(i - d)}`, `n${d}:${at(i + d)}`);
  // A wider unordered window: "balance" or "من" a few words back changes what a number or name is.
  for (let d = 1; d <= 6; d++) out.push(`lw:${at(i - d)}`);
  if (at(i)[0] !== '#') trigrams(at(i), 'tc:', out);
  if (tokens.slice(0, i).some((t) => t.norm === '#d')) out.push('after-decimal');
  return [...new Set(out.map(bucket))];
}
