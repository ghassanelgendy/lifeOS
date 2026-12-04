/**
 * Dates, times and durations the app formats in English ("Fri, Dec 4", "7:00 AM", "6h 50m").
 * Only strings made up entirely of these are rewritten; digits are left as they are.
 */
const MONTHS: Record<string, string> = {
  jan: 'يناير', feb: 'فبراير', mar: 'مارس', apr: 'أبريل', may: 'مايو', jun: 'يونيو',
  jul: 'يوليو', aug: 'أغسطس', sep: 'سبتمبر', oct: 'أكتوبر', nov: 'نوفمبر', dec: 'ديسمبر',
};
const DAYS: Record<string, string> = {
  sun: 'الأحد', mon: 'الإثنين', tue: 'الثلاثاء', wed: 'الأربعاء', thu: 'الخميس', fri: 'الجمعة', sat: 'السبت',
};

const MONTH = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
const DAY = '(Sun(?:day)?|Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?)';
const TIME = '(\\d{1,2}:\\d{2}) ?([AP]M)';

const month = (m: string) => MONTHS[m.slice(0, 3).toLowerCase()];
const time = (clock: string, half: string) => `${clock} ${half === 'AM' ? 'ص' : 'م'}`;
const UNITS: Record<string, string> = { h: 'س', m: 'د', s: 'ث' };
const duration = (n: string, unit: string) => `${n} ${UNITS[unit]}`;
const glued = (n: string, unit: string) => duration(n, unit).replace(' ', '\u00a0');

type Rule = [RegExp, (...parts: string[]) => string];
const rule = (source: string, format: Rule[1]): Rule => [new RegExp(`^${source}$`), format];

const RULES: Rule[] = [
  rule(TIME, time),
  rule(`${TIME} ?([–-]) ?${TIME}`, (a, ah, dash, b, bh) => `${time(a, ah)} ${dash} ${time(b, bh)}`),
  rule(`${DAY}, ${MONTH} (\\d{1,2})(?:, (\\d{4}))?`, (d, m, n, y) => `${DAYS[d.slice(0, 3).toLowerCase()]}، ${n} ${month(m)}${y ? ` ${y}` : ''}`),
  rule(`${MONTH} (\\d{1,2})(?:, (\\d{4}))?`, (m, n, y) => `${n} ${month(m)}${y ? ` ${y}` : ''}`),
  rule(`(\\d{1,2}) ${MONTH}(?: (\\d{4}))?`, (n, m, y) => `${n} ${month(m)}${y ? ` ${y}` : ''}`),
  rule(`${MONTH} (\\d{4})`, (m, y) => `${month(m)} ${y}`),
  rule(`(?:${MONTH} (\\d{1,2})|(\\d{1,2}) ${MONTH}), ${TIME}`, (m, n, n2, m2, clock, half) => `${n ?? n2} ${month(m ?? m2)}، ${time(clock, half)}`),
  rule(`${MONTH} (\\d{1,2}) ?(→|–|-) ?${MONTH} (\\d{1,2})`, (m, n, dash, m2, n2) => `${n} ${month(m)} ${dash} ${n2} ${month(m2)}`),
  rule('(\\d{1,3})([hm])', duration),
  rule('(\\d{1,3})(h) (\\d{1,2})(m)', (a, au, b, bu) => `${duration(a, au)} ${duration(b, bu)}`),
  // Timer readings (`formatDuration`): each number is glued to its unit, so a narrow card wraps between parts.
  rule('(\\d{1,2})(s)', (n, u) => glued(n, u)),
  rule('(\\d{1,2})(m) (\\d{1,2})(s)', (a, au, b, bu) => `${glued(a, au)} ${glued(b, bu)}`),
];

export function translateDateText(text: string): string | null {
  if (text.length > 40) return null;
  for (const [regex, format] of RULES) {
    const match = regex.exec(text);
    if (match) return format(...match.slice(1));
  }
  return null;
}
