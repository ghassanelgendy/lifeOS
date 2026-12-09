export function getWeeklyWrapKey(d: Date): string {
  const target = new Date(d.getTime());
  const day = target.getDay();
  if (day === 0) {
    target.setDate(target.getDate() - 1); // Sunday -> Saturday
  }
  return `${target.getFullYear()}-${(target.getMonth() + 1).toString().padStart(2, '0')}-${target.getDate().toString().padStart(2, '0')}`;
}

export function getMonthlyWrapKey(d: Date): string {
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}`;
}

export function getYearlyWrapKey(year: number): string {
  return `yearly-${year}`;
}

/** Returns the featured wrap year during Dec 15–31 (current year) or Jan 1–15 (previous year), else null. */
export function isYearlyWrapWindow(now: Date = new Date()): number | null {
  const month = now.getMonth(); // 0-indexed: 0 = Jan, 11 = Dec
  const day = now.getDate();
  if (month === 11 && day >= 15) return now.getFullYear();
  if (month === 0 && day <= 15) return now.getFullYear() - 1;
  return null;
}

export function getDefaultWrapYear(now: Date = new Date()): number {
  return isYearlyWrapWindow(now) ?? now.getFullYear();
}

export function checkWrapStatus(now: Date = new Date()) {
  const dayOfWeek = now.getDay();
  const dayOfMonth = now.getDate();
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  // Saturday (6) or Sunday (0)
  const isWeeklyWrapDay = dayOfWeek === 6 || dayOfWeek === 0;
  // Last 3 days of month (e.g. 28, 29, 30 in a 30-day month)
  const isMonthlyWrapDay = dayOfMonth >= lastDayOfMonth - 2;

  const weeklyWrapKey = getWeeklyWrapKey(now);
  const monthlyWrapKey = getMonthlyWrapKey(now);

  return {
    isWeeklyWrapDay,
    isMonthlyWrapDay,
    weeklyWrapKey,
    monthlyWrapKey,
  };
}
