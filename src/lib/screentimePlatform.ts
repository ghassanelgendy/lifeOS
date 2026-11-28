/** YYYY-MM-DD for comparisons (handles ISO timestamps from some clients). */
export function screentimeDateKey(date: string | null | undefined): string {
  if (!date) return '';
  const s = String(date).trim();
  return s.length >= 10 ? s.slice(0, 10) : s;
}

export type ScreentimeUiPlatform = 'android' | 'ios' | 'windows' | 'linux';

export const SCREENTIME_PLATFORM_ORDER: readonly ScreentimeUiPlatform[] = [
  'android',
  'ios',
  'windows',
  'linux',
];

/**
 * Map DB/platform strings to the UI bucket. Windows agents may send Win32, Linux agents send
 * linux/ubuntu, Android native bridge sends android, iOS shortcuts send ios/iphone/ipados.
 */
export function screentimeUiPlatform(platform: string | null | undefined): ScreentimeUiPlatform | null {
  const n = String(platform ?? '')
    .toLowerCase()
    .trim();
  if (!n) return null;
  if (n === 'android' || n.startsWith('android ')) return 'android';
  if (n === 'ios' || n === 'iphone' || n === 'ipados') return 'ios';
  if (
    n === 'windows' ||
    n === 'win32' ||
    n === 'win64' ||
    n.startsWith('windows ') ||
    n.includes('windows nt') ||
    (n.includes('microsoft') && (n.includes('windows') || n.includes('win32') || n.includes('win64')))
  ) {
    return 'windows';
  }
  if (
    n === 'linux' ||
    n === 'ubuntu' ||
    n === 'debian' ||
    n === 'fedora' ||
    n === 'arch' ||
    n.includes('linux') ||
    n.includes('ubuntu')
  ) {
    return 'linux';
  }
  return null;
}

export function platformLabelTracked(platform: string | null | undefined): string {
  const b = screentimeUiPlatform(platform);
  if (b === 'android') return 'Android';
  if (b === 'ios') return 'iOS';
  if (b === 'windows') return 'Windows';
  if (b === 'linux') return 'Linux';
  return '';
}

/**
 * Automatically detects which device platforms actually have screen-time logs for this account.
 * Returns them in canonical display order (`android`, `ios`, `windows`, `linux`) so an
 * Android-only user never sees empty Windows/iOS/Linux rows or filters (and vice versa).
 */
export function detectActiveScreentimePlatforms(
  ...collections: Array<ReadonlyArray<{ platform?: string | null; total_time_seconds?: number | null }> | null | undefined>
): ScreentimeUiPlatform[] {
  const found = new Set<ScreentimeUiPlatform>();
  for (const list of collections) {
    if (!list) continue;
    for (const row of list) {
      const b = screentimeUiPlatform(row.platform);
      if (b) found.add(b);
    }
  }
  return SCREENTIME_PLATFORM_ORDER.filter((p) => found.has(p));
}

/** Formats detected platforms into a natural label, e.g. "Android", "Android & Windows", "iOS, Windows & Linux". */
export function formatActivePlatformsLabel(platforms: readonly ScreentimeUiPlatform[]): string {
  const labels = platforms.map((p) => platformLabelTracked(p)).filter(Boolean);
  if (labels.length === 0) return 'Your devices';
  if (labels.length === 1) return labels[0];
  if (labels.length === 2) return `${labels[0]} & ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`;
}
