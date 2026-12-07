export interface MerchantMatch {
  category: string;
  confidence: number;
  source: 'curated' | 'keyword';
  brand?: string;
}

type AliasKind = 'strong' | 'exact_only' | 'ambiguous' | 'weak';

interface CuratedEntry {
  alias: string;
  category: string;
  kind: AliasKind;
}

interface KeywordGroup {
  category: string;
  keywords: string[];
}

const ARABIC_DIACRITICS_AND_TATWEEL = /[\u0640\u064B-\u065F\u0670]/g;
const PAYMENT_FACILITATOR_PREFIX = /^\s*(paymob|fawry|geidea|kashier|paypal|sq)\s*\*\s*/;
const NON_ALNUM_RUN = /[^\p{L}\p{N}]+/gu;
const LETTER_BEFORE_DIGIT = /(\p{L})(\p{N})/gu;
const DIGIT_BEFORE_LETTER = /(\p{N})(\p{L})/gu;
const PURE_DIGIT_TOKEN = /^\p{N}+$/u;

const UBER_COMPOUND_TOKEN = /^(uber)(trip|trips|eats|eg|egypt|bv|ride|rides|pending|help)$/;
const BRAND_COMPOUND_TOKEN =
  /^(kfc|carrefour|mcdonalds|mcdonald|talabat|starbucks|spinneys|vodafone|netflix|spotify|breadfast|vezeeta|supermarket)(\p{L}+)$/u;
const BRAND_COMPOUND_EXACT = new Set([
  'kfc',
  'carrefour',
  'mcdonalds',
  'mcdonald',
  'talabat',
  'starbucks',
  'spinneys',
  'vodafone',
  'netflix',
  'spotify',
  'breadfast',
  'vezeeta',
  'supermarket',
]);

const EXACT_ONLY_IGNORED_TOKENS = new Set(['eg', 'egypt', 'cash']);

const GENERIC_RULE_WORDS = new Set([
  'user',
  'card',
  'account',
  'acc',
  'order',
  'cash',
  'gate',
  'branch',
  'pos',
  'ref',
  'transfer',
  'payment',
]);

export function normalizeMerchant(entity: string): string {
  let s = entity.normalize('NFKC').toLowerCase();
  s = s
    .replace(ARABIC_DIACRITICS_AND_TATWEEL, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
  s = s.replace(PAYMENT_FACILITATOR_PREFIX, '');
  s = s.replace(NON_ALNUM_RUN, ' ');
  s = s.replace(LETTER_BEFORE_DIGIT, '$1 $2').replace(DIGIT_BEFORE_LETTER, '$1 $2');
  return s.replace(/\s+/g, ' ').trim();
}

const RAW_CURATED_ALIASES: ReadonlyArray<readonly [string, readonly string[]]> = [
  [
    'food',
    [
      'talabat',
      'طلبات',
      'elmenus',
      'breadfast',
      'instashop',
      'mrsool',
      'uber eats',
      'careem food',
      'didi food',
      'noon food',
      'carrefour',
      'كارفور',
      'spinneys',
      'seoudi',
      'سعودي ماركت',
      'metro',
      'metro market',
      'kazyon',
      'كازيون',
      'bim',
      'hyperone',
      'hyper one',
      'gourmet',
      'gourmet egypt',
      'mcdonald',
      'mcdonalds',
      'mcdonald s',
      'ماكدونالدز',
      'kfc',
      'pizza hut',
      'dominos',
      'domino s',
      'hardees',
      'buffalo burger',
      'cook door',
      'starbucks',
      'cilantro',
      'costa coffee',
    ],
  ],
  [
    'transport',
    [
      'uber',
      'أوبر',
      'careem',
      'كريم',
      'indrive',
      'in drive',
      'didi',
      'swvl',
      'cairo metro',
      'مترو الانفاق',
      'shell',
      'mobil',
      'totalenergies',
      'total energies',
      'wataniya',
      'misr petroleum',
      'chillout',
      'adnoc',
    ],
  ],
  [
    'utilities',
    [
      'vodafone',
      'فودافون',
      'orange',
      'orange egypt',
      'اورانج',
      'etisalat',
      'اتصالات',
      'telecom egypt',
      'المصرية للاتصالات',
      'te data',
      'town gas',
      'taqa gas',
      'petrotrade',
      'بتروتريد',
    ],
  ],
  [
    'health',
    [
      'el ezaby',
      'elezaby',
      'العزبي',
      'seif pharmacies',
      'misr pharmacies',
      'vezeeta',
      'فيزيتا',
      'al borg',
      'البرج',
      'al mokhtabar',
      'المختبر',
      'cleopatra hospital',
      'golds gym',
      'gold s gym',
    ],
  ],
  [
    'shopping',
    [
      'amazon',
      'امازون',
      'noon',
      'نون',
      'jumia',
      'جوميا',
      'b tech',
      '2b',
      'raya',
      'ikea',
      'zara',
      'h m',
      'lc waikiki',
      'defacto',
      'town team',
      'virgin megastore',
      'sharaf dg',
    ],
  ],
  [
    'entertainment',
    [
      'netflix',
      'spotify',
      'anghami',
      'انغامي',
      'shahid',
      'شاهد',
      'watch it',
      'youtube',
      'osn',
      'playstation',
      'steam',
      'vox cinemas',
      'apple com bill',
      'apple com',
    ],
  ],
  ['education', ['udemy', 'coursera']],
];

const EXACT_ONLY_SET = new Set(['orange', 'اورانج'].map(normalizeMerchant));
const AMBIGUOUS_SET = new Set(
  [
    'noon',
    'نون',
    'raya',
    'shell',
    'mobil',
    'h m',
    '2b',
    'البرج',
    'المختبر',
    'didi',
    'bim',
    'careem',
    'uber',
    'أوبر',
  ].map(normalizeMerchant),
);
const WEAK_SET = new Set(['كريم', 'shahid', 'شاهد'].map(normalizeMerchant));

const CURATED_ENTRIES: CuratedEntry[] = RAW_CURATED_ALIASES.flatMap(([category, aliases]) =>
  aliases.map((rawAlias) => {
    const alias = normalizeMerchant(rawAlias);
    let kind: AliasKind = 'strong';
    if (EXACT_ONLY_SET.has(alias)) {
      kind = 'exact_only';
    } else if (AMBIGUOUS_SET.has(alias)) {
      kind = 'ambiguous';
    } else if (WEAK_SET.has(alias)) {
      kind = 'weak';
    }
    return { alias, category, kind };
  }),
);

function removePureDigitTokens(text: string): string {
  return text
    .split(' ')
    .filter((tok) => tok.length > 0 && !PURE_DIGIT_TOKEN.test(tok))
    .join(' ');
}

const NON_WEAK_STRIPPED_ALIASES = new Set(
  CURATED_ENTRIES.filter((entry) => entry.kind !== 'weak')
    .map((entry) => removePureDigitTokens(entry.alias))
    .filter((alias) => alias.length > 0),
);

const RAW_KEYWORDS: ReadonlyArray<readonly [string, readonly string[]]> = [
  [
    'health',
    [
      'pharmacy',
      'pharmacies',
      'hospital',
      'hospitals',
      'clinic',
      'clinics',
      'medical',
      'lab',
      'labs',
      'gym',
      'doctor',
      'doctors',
      'dental',
      'صيدلية',
      'صيدليات',
      'مستشفى',
      'عيادة',
      'معمل',
    ],
  ],
  [
    'food',
    [
      'restaurant',
      'restaurants',
      'cafe',
      'cafes',
      'coffee',
      'pizza',
      'grill',
      'kitchen',
      'market',
      'markets',
      'supermarket',
      'supermarkets',
      'hypermarket',
      'grocery',
      'groceries',
      'bakery',
      'dining',
      'food',
      'foods',
      'foodcourt',
      'food court',
      'مطعم',
      'كافيه',
      'قهوة',
      'سوبر ماركت',
      'سوبرماركت',
      'مخبز',
      'حلواني',
    ],
  ],
  [
    'education',
    [
      'school',
      'schools',
      'university',
      'academy',
      'course',
      'courses',
      'education',
      'مدرسة',
      'جامعة',
      'تعليم',
    ],
  ],
  [
    'transport',
    [
      'petrol',
      'fuel',
      'gas station',
      'parking',
      'taxi',
      'mwaslat',
      'mobility',
      'transport',
      'bolt',
      'بنزينة',
      'بنزين',
      'مواصلات',
    ],
  ],
  ['entertainment', ['cinema', 'cinemas', 'game', 'games', 'entertainment', 'سينما']],
  ['shopping', ['mall', 'store', 'stores', 'shop', 'shops', 'shopping', 'متجر']],
];

const KEYWORD_GROUPS: KeywordGroup[] = RAW_KEYWORDS.map(([category, keywords]) => ({
  category,
  keywords: keywords.map(normalizeMerchant),
}));

function prepareForMatching(normalized: string): string {
  if (!normalized) return '';
  return normalized
    .split(' ')
    .map((token) => {
      if (UBER_COMPOUND_TOKEN.test(token)) {
        return token.replace(UBER_COMPOUND_TOKEN, '$1 $2');
      }
      if (!BRAND_COMPOUND_EXACT.has(token) && BRAND_COMPOUND_TOKEN.test(token)) {
        return token.replace(BRAND_COMPOUND_TOKEN, '$1 $2');
      }
      return token;
    })
    .join(' ');
}

function getTextVariants(prepared: string): string[] {
  if (!prepared) return [];
  const strippedAl = prepared
    .split(' ')
    .map((token) => (token.length > 3 && token.startsWith('ال') ? token.slice(2) : token))
    .join(' ');
  return strippedAl === prepared ? [prepared] : [prepared, strippedAl];
}

function containsWholeTokens(text: string, needle: string): boolean {
  if (!text || !needle) return false;
  return (' ' + text + ' ').includes(' ' + needle + ' ');
}

function startsWithWholeTokens(text: string, needle: string): boolean {
  return text === needle || text.startsWith(needle + ' ');
}

function removeWholeTokens(text: string, needle: string): string {
  const needleTokens = needle.split(' ');
  const textTokens = text.split(' ');
  const result: string[] = [];
  let i = 0;

  while (i < textTokens.length) {
    let matches = i + needleTokens.length <= textTokens.length;
    if (matches) {
      for (let j = 0; j < needleTokens.length; j++) {
        if (textTokens[i + j] !== needleTokens[j]) {
          matches = false;
          break;
        }
      }
    }
    if (matches) {
      i += needleTokens.length;
    } else {
      result.push(textTokens[i]);
      i += 1;
    }
  }

  return result.join(' ');
}

function matchesExactOnly(variants: string[], alias: string): boolean {
  return variants.some((variant) => {
    const cleaned = variant
      .split(' ')
      .filter(
        (tok) =>
          tok.length > 0 && !PURE_DIGIT_TOKEN.test(tok) && !EXACT_ONLY_IGNORED_TOKENS.has(tok),
      )
      .join(' ');
    return cleaned === alias;
  });
}

function pickLongest(entries: CuratedEntry[]): CuratedEntry {
  let best = entries[0];
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].alias.length > best.alias.length) {
      best = entries[i];
    }
  }
  return best;
}

function hasConflictingKeyword(variants: string[], entry: CuratedEntry): boolean {
  const remainderVariants: string[] = [];
  for (const variant of variants) {
    if (containsWholeTokens(variant, entry.alias)) {
      const remainder = removeWholeTokens(variant, entry.alias);
      for (const rv of getTextVariants(remainder)) {
        if (!remainderVariants.includes(rv)) {
          remainderVariants.push(rv);
        }
      }
    }
  }

  if (remainderVariants.length === 0) return false;

  for (const group of KEYWORD_GROUPS) {
    if (group.category === entry.category) continue;
    for (const kw of group.keywords) {
      if (remainderVariants.some((rv) => containsWholeTokens(rv, kw))) {
        return true;
      }
    }
  }

  return false;
}

export function keywordMerchant(entity: string | null | undefined): MerchantMatch | null {
  if (!entity) return null;
  const prepared = prepareForMatching(normalizeMerchant(entity));
  const variants = getTextVariants(prepared);
  if (variants.length === 0) return null;

  for (const group of KEYWORD_GROUPS) {
    for (const kw of group.keywords) {
      if (variants.some((variant) => containsWholeTokens(variant, kw))) {
        return {
          category: group.category,
          confidence: 0.6,
          source: 'keyword',
        };
      }
    }
  }

  return null;
}

export function lookupMerchant(entity: string | null | undefined): MerchantMatch | null {
  if (!entity) return null;
  const prepared = prepareForMatching(normalizeMerchant(entity));
  const variants = getTextVariants(prepared);
  if (variants.length === 0) return null;

  const strongMatches: CuratedEntry[] = [];
  const ambiguousMatches: CuratedEntry[] = [];
  const weakMatches: CuratedEntry[] = [];

  for (const entry of CURATED_ENTRIES) {
    if (entry.kind === 'exact_only') {
      if (matchesExactOnly(variants, entry.alias)) {
        strongMatches.push(entry);
      }
      continue;
    }

    if (!variants.some((variant) => containsWholeTokens(variant, entry.alias))) {
      continue;
    }

    if (entry.kind === 'strong') {
      strongMatches.push(entry);
    } else if (entry.kind === 'ambiguous') {
      ambiguousMatches.push(entry);
    } else {
      weakMatches.push(entry);
    }
  }

  if (strongMatches.length > 0) {
    const best = pickLongest(strongMatches);
    return {
      category: best.category,
      confidence: 0.95,
      source: 'curated',
      brand: best.alias,
    };
  }

  if (ambiguousMatches.length > 0) {
    const best = pickLongest(ambiguousMatches);
    if (hasConflictingKeyword(variants, best)) {
      return null;
    }
    const startsWithAlias = variants.some((variant) => startsWithWholeTokens(variant, best.alias));
    if (startsWithAlias) {
      return {
        category: best.category,
        confidence: 0.95,
        source: 'curated',
        brand: best.alias,
      };
    }
    return {
      category: best.category,
      confidence: 0.6,
      source: 'keyword',
      brand: best.alias,
    };
  }

  if (weakMatches.length > 0) {
    const best = pickLongest(weakMatches);
    if (hasConflictingKeyword(variants, best)) {
      return null;
    }
    return {
      category: best.category,
      confidence: 0.6,
      source: 'keyword',
      brand: best.alias,
    };
  }

  return null;
}

export function isMerchantAlias(text: string): boolean {
  const prepared = prepareForMatching(normalizeMerchant(text));
  const stripped = removePureDigitTokens(prepared);
  if (!stripped) return false;
  return NON_WEAK_STRIPPED_ALIASES.has(stripped);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function merchantRulePattern(
  entity: string,
  options?: { exact?: boolean },
): string | null {
  const raw = entity.trim();
  const lower = raw.toLowerCase();
  if (!raw || lower === 'atm' || lower === 'quick expense') {
    return null;
  }

  const exact = (value: string): string => '^' + escapeRegex(value) + '$';

  if (options?.exact) {
    return exact(raw);
  }

  if (/^\+?[\d\s-]{7,}$/.test(raw)) {
    return exact(raw);
  }

  let stem = raw;
  while (true) {
    const next = stem
      .replace(/[\s*#._-]+(eg|egypt|oc)$/i, '')
      .replace(/[\s#*._-]*(?<!\d)\d{1,6}$/, '');
    if (next === stem) break;
    stem = next;
  }

  if (/\d{7,}/.test(stem)) {
    return exact(raw);
  }

  let words = stem.split(/[\s#*._-]+/).filter(Boolean);
  if (words.length === 0) {
    return exact(raw);
  }

  if (words.every((word) => GENERIC_RULE_WORDS.has(word.toLowerCase()))) {
    return exact(raw);
  }

  if (words.join('').length < 3) {
    words = raw.split(/[\s#*._-]+/).filter(Boolean);
  }

  const body = words.map(escapeRegex).join('[\\s#*._-]*');
  const num = '(?:[\\s#*._-]*(?<!\\d)\\d{1,6}(?!\\d))*';
  return '^\\s*' + body + num + '(?:\\s+(?:eg|egypt|oc))?' + num + '\\s*$';
}
