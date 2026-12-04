import { describe, expect, it } from 'vitest';
import { translateDateText } from './dateText';

describe('translateDateText', () => {
  it.each([
    ['7:00 AM', '7:00 ص'],
    ['11:30 PM – 7:00 AM', '11:30 م – 7:00 ص'],
    ['Fri, Dec 4', 'الجمعة، 4 ديسمبر'],
    ['Friday, December 4', 'الجمعة، 4 ديسمبر'],
    ['Dec 4, 2026', '4 ديسمبر 2026'],
    ['04 Dec 2026', '04 ديسمبر 2026'],
    ['December 2026', 'ديسمبر 2026'],
    ['4 Dec, 6:58 PM', '4 ديسمبر، 6:58 م'],
    ['Dec 4, 6:59 PM', '4 ديسمبر، 6:59 م'],
    ['Nov 22 → Nov 28', '22 نوفمبر → 28 نوفمبر'],
    ['6h 50m', '6 س 50 د'],
    ['45m', '45 د'],
    ['0s', '0\u00a0ث'],
    ['24m 58s', '24\u00a0د 58\u00a0ث'],
  ])('%s', (input, expected) => expect(translateDateText(input)).toBe(expected));

  it.each(['Mayor 4', 'Buy milk at 7', 'May be', '5G', 'Room 12 March plan'])('leaves %s alone', (input) =>
    expect(translateDateText(input)).toBeNull(),
  );
});
