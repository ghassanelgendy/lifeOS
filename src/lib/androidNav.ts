import { NAV_ITEMS, type NavItem } from '../components/navItems';

/** Logic for the Android app shell (AppShell.android.tsx): navigation bar, "More" sheet, top app bar. */

/** The four routed navigation-bar destinations. The fifth, "More", opens a sheet. */
export const ANDROID_PRIMARY_HREFS = ['/dashboard', '/tasks', '/habits', '/finance'] as const;

export const ANDROID_PRIMARY_ITEMS: NavItem[] = ANDROID_PRIMARY_HREFS.map(
  (href) => NAV_ITEMS.find((item) => item.href === href)!,
);

/** Screens with their own bottom input/controls; the navigation bar is hidden there (as on web). */
const FULL_SCREEN_HREFS = ['/chat', '/quran'];

const TITLES: Record<string, string> = {
  '/points': 'Points & Rewards',
  '/quran': 'Quran Memorizer',
  '/azkar': 'Daily Azkar',
};

const isUnder = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function isPrimaryDestination(pathname: string): boolean {
  return pathname === '/' || ANDROID_PRIMARY_HREFS.some((href) => isUnder(pathname, href));
}

export function showsNavigationBar(pathname: string): boolean {
  return !FULL_SCREEN_HREFS.some((href) => isUnder(pathname, href));
}

export function screenTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  const found = NAV_ITEMS.find((item) => isUnder(pathname, item.href));
  if (!found) return 'LifeOS';
  return TITLES[found.href] ?? found.label;
}

export interface MoreItemsOptions {
  aiEnabled: boolean;
  /** The user's module order and visibility (Settings › Layout). */
  order: string[];
  visible: Record<string, boolean>;
  /** A weekly/monthly wrap is waiting: Analytics is listed even if the user hid it. */
  wrapReady: boolean;
}

/** Every route that isn't on the navigation bar, in the user's order, with Settings last. */
export function moreItems({ aiEnabled, order, visible, wrapReady }: MoreItemsOptions): NavItem[] {
  const candidates = NAV_ITEMS.filter(
    (item) =>
      item.href !== '/settings' &&
      !(ANDROID_PRIMARY_HREFS as readonly string[]).includes(item.href) &&
      (aiEnabled || item.href !== '/chat'),
  );
  const rank = (item: NavItem) => {
    const i = order.indexOf(item.href);
    return i === -1 ? order.length : i;
  };
  const listed = [...candidates]
    .sort((a, b) => rank(a) - rank(b))
    .filter((item) => visible[item.href] !== false || (wrapReady && item.href === '/analytics'));
  return [...listed, ...NAV_ITEMS.filter((item) => item.href === '/settings')];
}

export type RouteTransition = 'fade-through' | 'shared-axis-forward' | 'shared-axis-back';

/**
 * M3 motion for a route change (DESIGN.md › Motion): pushing into a detail screen and popping out
 * of one use shared-axis X; switching navigation-bar destinations (and anything else) fades through.
 * `from` is null on the first screen.
 */
export function routeTransition(
  from: string | null,
  to: string,
  navigation: 'POP' | 'PUSH' | 'REPLACE',
): RouteTransition {
  if (from === null || navigation === 'REPLACE') return 'fade-through';
  if (navigation === 'POP') return isPrimaryDestination(from) ? 'fade-through' : 'shared-axis-back';
  return isPrimaryDestination(to) ? 'fade-through' : 'shared-axis-forward';
}

export interface ScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

/**
 * Whether a scroll event means the page content is scrolled under the top app bar.
 * `null` = ignore the event: it came from a horizontal strip or a small inner list, not the page.
 */
export function scrolledUnderAppBar(target: ScrollMetrics, containerHeight: number): boolean | null {
  if (target.scrollHeight <= target.clientHeight) return null;
  if (target.clientHeight < containerHeight / 2) return null;
  return target.scrollTop > 0;
}
