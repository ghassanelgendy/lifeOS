import { describe, expect, it } from 'vitest';
import { hijriCell, hijriDay, hijriRange } from './hijri';

// 1 Ramadan 1447 in the Umm al-Qura calendar.
const ramadan = new Date(2026, 1, 18);

describe('hijri labels', () => {
  it('names the month only where it begins', () => {
    expect(hijriCell(ramadan, 0, 'en')).toBe('1 Ramadan');
    expect(hijriCell(new Date(2026, 1, 19), 0, 'en')).toBe('2');
    expect(hijriCell(ramadan, 0, 'ar')).toBe('1 رمضان');
  });

  it('applies the moon-sighting adjustment', () => {
    expect(hijriDay(ramadan, 1, 'en')).toBe('2 Ramadan 1447 AH');
    expect(hijriDay(new Date(2026, 1, 19), -1, 'ar-EG')).toBe('1 رمضان 1447 هـ');
  });

  it('covers one month, two months and a new year', () => {
    expect(hijriRange(ramadan, ramadan, 0, 'en')).toBe('Ramadan 1447 AH');
    expect(hijriRange(new Date(2026, 1, 1), new Date(2026, 1, 28), 0, 'en')).toBe('Shaban – Ramadan 1447 AH');
    expect(hijriRange(new Date(2026, 5, 1), new Date(2026, 5, 30), 0, 'en')).toBe('Dhu al-Hijjah 1447 – Muharram 1448 AH');
  });
});
