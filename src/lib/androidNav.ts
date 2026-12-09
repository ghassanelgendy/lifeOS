import { NAV_ITEMS, type NavItem } from '../components/navItems';

/** Logic for the Android app shell (AppShell.android.tsx): navigation bar, "More" sheet, top app bar. */

/** The default navigation-bar destinations. The user can change them; the fifth, "More", opens a sheet. */
export const ANDROID_PRIMARY_HREFS: readonly string[] = ['/dashboard', '/tasks', '/habits', '/finance'];

/**
 * Exactly four navigation-bar destinations from the user's choice: unknown, repeated and unavailable
 * entries are dropped and the gaps filled from the defaults. Settings is always reached through "More".
 */
export function primaryItems(chosen: readonly string[] = ANDROID_PRIMARY_HREFS, aiEnabled = true): NavItem[] {
  const hrefs = [...new Set([...chosen, ...ANDROID_PRIMARY_HREFS])];
  return hrefs
    .flatMap((href) => NAV_ITEMS.filter((item) => item.href === href))
    .filter((item) => item.href !== '/settings' && (aiEnabled || item.href !== '/chat'))
    .slice(0, ANDROID_PRIMARY_HREFS.length);
}

export interface AddAction {
  /** Window event the screen listens for. */
  event: string;
  /** Translation key for the button's accessible name. */
  labelKey: 'dashboard.quickAdd' | 'tasks.newTask' | 'habits.newHabit' | 'finance.addTransaction';
}

const ADD_ACTIONS: Record<string, AddAction> = {
  '/dashboard': { event: 'lifeos:dashboard:add', labelKey: 'dashboard.quickAdd' },
  '/tasks': { event: 'lifeos:openNewTask', labelKey: 'tasks.newTask' },
  '/habits': { event: 'lifeos:habits:add', labelKey: 'habits.newHabit' },
  '/finance': { event: 'lifeos:finance:add', labelKey: 'finance.addTransaction' },
};

/** What the navigation bar's `+` button does on this screen, if it has one. */
export function addAction(pathname: string): AddAction | undefined {
  return ADD_ACTIONS[pathname === '/' ? '/dashboard' : pathname];
}

/** Screens with their own bottom input; the navigation bar is hidden there. */
const FULL_SCREEN_HREFS = ['/chat', '/yearly-wrap'];

const TITLES: Record<string, string> = {
  '/points': 'Points & Rewards',
  '/quran': 'Quran Memorizer',
  '/azkar': 'Daily Azkar',
  '/yearly-wrap': 'Yearly Wrap',
};

const isUnder = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function isPrimaryDestination(pathname: string, primary = ANDROID_PRIMARY_HREFS): boolean {
  return pathname === '/' || primary.some((href) => isUnder(pathname, href));
}

export function showsNavigationBar(pathname: string): boolean {
  return !FULL_SCREEN_HREFS.some((href) => isUnder(pathname, href));
}

export function screenTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard';
  if (isUnder(pathname, '/yearly-wrap')) return TITLES['/yearly-wrap'];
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
  /** What is on the navigation bar. */
  primary?: readonly string[];
}

/** Every route that isn't on the navigation bar, in the user's order, with Settings last. */
export function moreItems({
  aiEnabled,
  order,
  visible,
  wrapReady,
  primary = ANDROID_PRIMARY_HREFS,
}: MoreItemsOptions): NavItem[] {
  const candidates = NAV_ITEMS.filter(
    (item) =>
      item.href !== '/settings' &&
      !primary.includes(item.href) &&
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
  primary = ANDROID_PRIMARY_HREFS,
): RouteTransition {
  if (from === null || navigation === 'REPLACE') return 'fade-through';
  if (navigation === 'POP') return isPrimaryDestination(from, primary) ? 'fade-through' : 'shared-axis-back';
  return isPrimaryDestination(to, primary) ? 'fade-through' : 'shared-axis-forward';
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
