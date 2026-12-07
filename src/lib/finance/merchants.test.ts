import { describe, expect, it } from 'vitest';
import {
  isMerchantAlias,
  keywordMerchant,
  lookupMerchant,
  merchantRulePattern,
  normalizeMerchant,
} from '../../../supabase/functions/_shared/merchants.ts';

const cat = (s: string): string | null =>
  (lookupMerchant(s) ?? keywordMerchant(s))?.category ?? null;

describe('normalizeMerchant', () => {
  it('normalizes payment facilitators, Arabic variants, punctuation, and letter/digit boundaries', () => {
    expect(normalizeMerchant('FAWRY*TALABAT')).toBe('talabat');
    expect(normalizeMerchant('CARREFOUR0123')).toBe('carrefour 0123');
    expect(normalizeMerchant('19011Pharmacies')).toBe('19011 pharmacies');
    expect(normalizeMerchant('أوبر')).toBe('اوبر');
    expect(normalizeMerchant('صيدلية مستشفى')).toBe('صيدليه مستشفي');
    expect(normalizeMerchant('صَيْدَلِيَّةُ العَزَبِي')).toBe('صيدليه العزبي');
  });
});

describe('lookupMerchant and keywordMerchant categorization', () => {
  const cases: ReadonlyArray<readonly [string, string | null]> = [
    ['Uber Eats', 'food'],
    ['CAIRO METRO', 'transport'],
    ['TOWN GAS', 'utilities'],
    ['Boltware', null],
    ['VALU', null],
    ['FAWRY*TALABAT', 'food'],
    ['Virgin Megastore', 'shopping'],
    ['صيدلية العزبي', 'health'],
    ['TALABAT', 'food'],
    ['BreadFast', 'food'],
    ['SEOUDI', 'food'],
    ['EL EZABY', 'health'],
    ['VEZEETA', 'health'],
    ['elmenus', 'food'],
    ['AMAZON EG', 'shopping'],
    ['JUMIA', 'shopping'],
    ['shell', 'transport'],
    ['MOBIL', 'transport'],
    ['Udemy', 'education'],
    ['CILANTRO', 'food'],
    ['Smart Gym', 'health'],
    ['AFTER NOON CAFE', 'food'],
    ['Raya Restaurant', 'food'],
    ['DR H M CLINIC', 'health'],
    ['SEA SHELL RESTAURANT', 'food'],
    ['Careem Food', 'food'],
    ['Cairo University Hospital', 'health'],
    ['Orange juice', null],
    ['ORANGE EGYPT', 'utilities'],
    ['كافيه البرج', 'food'],
    ['CARREFOUR0123', 'food'],
    ['KFCMAADI', 'food'],
    ['UBERTRIP', 'transport'],
    ['MCDONALDS123', 'food'],
    ['METRO', 'food'],
    ['Gourmet', 'food'],
    ['Abou Tarek Restaurants', 'food'],
    ['FOODCOURT', 'food'],
    ['SUPERMARKETELNOUR', 'food'],
    ['Mwaslat Misr', 'transport'],
    ['Bolt', 'transport'],
    ['19011 Pharmacies', 'health'],
    ['VIRGIN MEGASTORE', 'shopping'],
    ['Dominos Pizza', 'food'],
  ];

  it.each(cases)('categorizes %s as %s', (input, expected) => {
    expect(cat(input)).toBe(expected);
  });

  it('assigns lower confidence to non-leading ambiguous and weak matches', () => {
    const noonMatch = lookupMerchant('lunch at noon');
    expect(noonMatch).not.toBeNull();
    expect(noonMatch!.confidence).toBeLessThan(0.9);

    const kareemMatch = lookupMerchant('كريم');
    expect(kareemMatch?.confidence).toBe(0.6);
  });
});

describe('isMerchantAlias', () => {
  it('returns true only when the whole text is a non-weak curated alias', () => {
    expect(isMerchantAlias('talabat')).toBe(true);
    expect(isMerchantAlias('Talabat 123')).toBe(true);
    expect(isMerchantAlias('2B')).toBe(true);
    expect(isMerchantAlias('lunch at noon')).toBe(false);
    expect(isMerchantAlias('orange juice')).toBe(false);
    expect(isMerchantAlias('gift for Raya')).toBe(false);
    expect(isMerchantAlias('كريم')).toBe(false);
  });
});

describe('merchantRulePattern', () => {
  it('matches merchant variants with trailing numbers or country codes without over-matching', () => {
    const pattern = merchantRulePattern('CARREFOUR 0123');
    expect(pattern).not.toBeNull();
    const re = new RegExp(pattern!, 'i');
    expect(re.test('Carrefour 456')).toBe(true);
    expect(re.test('CARREFOUR0123 EG')).toBe(true);
    expect(re.test('Carrefour Pharmacy')).toBe(false);
  });

  it('uses exact matching for generic entity words', () => {
    const pairs: ReadonlyArray<readonly [string, string]> = [
      ['User 1234', 'User 5678'],
      ['Gate 3', 'Gate 4'],
      ['Cash 100', 'Cash 200'],
      ['Order #4411', 'Order #9'],
    ];

    for (const [source, other] of pairs) {
      const pattern = merchantRulePattern(source);
      expect(pattern).not.toBeNull();
      const re = new RegExp(pattern!, 'i');
      expect(re.test(source)).toBe(true);
      expect(re.test(other)).toBe(false);
    }
  });

  it('returns null for empty, ATM, and Quick expense', () => {
    expect(merchantRulePattern('Quick expense')).toBeNull();
    expect(merchantRulePattern('ATM')).toBeNull();
    expect(merchantRulePattern('')).toBeNull();
  });

  it('keeps phone numbers and long numeric identifiers exact', () => {
    const phonePattern = merchantRulePattern('01012345678');
    expect(phonePattern).not.toBeNull();
    const phoneRe = new RegExp(phonePattern!, 'i');
    expect(phoneRe.test('01012345678')).toBe(true);
    expect(phoneRe.test('01099999999')).toBe(false);
    expect(phoneRe.test('010123456789')).toBe(false);

    const shopPattern = merchantRulePattern('Shop 01012345678');
    expect(shopPattern).not.toBeNull();
    const shopRe = new RegExp(shopPattern!, 'i');
    expect(shopRe.test('Shop 01012345678')).toBe(true);
    expect(shopRe.test('Shop 01099999999')).toBe(false);
  });

  it('respects options.exact', () => {
    const pattern = merchantRulePattern('Ahmed Ali 12', { exact: true });
    expect(pattern).not.toBeNull();
    const re = new RegExp(pattern!, 'i');
    expect(re.test('Ahmed Ali 12')).toBe(true);
    expect(re.test('Ahmed Ali 13')).toBe(false);
  });
});
