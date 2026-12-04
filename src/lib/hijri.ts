/** Hijri (Umm al-Qura) labels for the calendar. `offset` is the moon-sighting adjustment in days. */
import { addDays } from 'date-fns';
import { formatHijri, HIJRI_MONTHS, toHijri, type HijriDate } from './bioPlan';
import type { AppLanguage } from './i18n';

const arabicMonth = new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura-nu-latn', { month: 'long' });

function monthName(date: Date, h: HijriDate, offset: number, lang: AppLanguage): string {
  if (lang === 'en') return HIJRI_MONTHS[h.month - 1];
  return arabicMonth.format(addDays(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12), offset));
}

/** For a day cell: the day number, with the month name where a month begins. */
export function hijriCell(date: Date, offset: number, lang: AppLanguage): string {
  const h = toHijri(date, offset);
  return h.day === 1 ? `1 ${monthName(date, h, offset, lang)}` : String(h.day);
}

export function hijriDay(date: Date, offset: number, lang: AppLanguage): string {
  const h = toHijri(date, offset);
  return lang === 'en' ? `${formatHijri(h)} AH` : `${h.day} ${monthName(date, h, offset, lang)} ${h.year} هـ`;
}

/** The Hijri month or months covered by a stretch of days, e.g. "Rajab – Shaban 1448 AH". */
export function hijriRange(start: Date, end: Date, offset: number, lang: AppLanguage): string {
  const a = toHijri(start, offset);
  const b = toHijri(end, offset);
  const era = lang === 'en' ? 'AH' : 'هـ';
  const first = monthName(start, a, offset, lang);
  const last = monthName(end, b, offset, lang);
  if (a.year !== b.year) return `${first} ${a.year} – ${last} ${b.year} ${era}`;
  return a.month === b.month ? `${first} ${a.year} ${era}` : `${first} – ${last} ${a.year} ${era}`;
}
