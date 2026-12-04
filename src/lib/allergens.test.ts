import { describe, expect, it } from 'vitest';
import { guessAllergens } from './allergens';

describe('guessAllergens', () => {
  it('reads English and Arabic names', () => {
    expect(guessAllergens('Cheese omelette')).toEqual(['dairy', 'egg']);
    expect(guessAllergens('Koshari كشري')).toEqual(['gluten']);
    expect(guessAllergens('ساندويتش بالجبنة والبيض')).toEqual(['dairy', 'egg']);
    expect(guessAllergens('Peanut butter toast')).toEqual(['peanut', 'gluten']);
    expect(guessAllergens('زبدة الفول السوداني')).toEqual(['peanut']);
  });

  it('does not match inside other words', () => {
    expect(guessAllergens('Coconut water')).toEqual([]);
    expect(guessAllergens('Eggplant')).toEqual([]);
    expect(guessAllergens('فاصوليا بيضا')).toEqual([]);
  });
});
