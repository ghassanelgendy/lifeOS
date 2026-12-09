import { describe, expect, it } from 'vitest';
import {
  isPrimaryDestination,
  moreItems,
  primaryItems,
  routeTransition,
  screenTitle,
  scrolledUnderAppBar,
  showsNavigationBar,
} from './androidNav';
import { NAV_ITEMS } from '../components/navItems';

describe('routeTransition', () => {
  it.each([
    [null, '/notes', 'POP', 'fade-through'],
    ['/dashboard', '/tasks', 'PUSH', 'fade-through'],
    ['/notes', '/tasks', 'PUSH', 'fade-through'],
    ['/dashboard', '/notes', 'PUSH', 'shared-axis-forward'],
    ['/notes', '/settings', 'PUSH', 'shared-axis-forward'],
    ['/notes', '/dashboard', 'POP', 'shared-axis-back'],
    ['/settings', '/notes', 'POP', 'shared-axis-back'],
    ['/tasks', '/dashboard', 'POP', 'fade-through'],
    ['/notes', '/dashboard', 'REPLACE', 'fade-through'],
  ] as const)('%s -> %s (%s) is %s', (from, to, navigation, expected) => {
    expect(routeTransition(from, to, navigation)).toBe(expected);
  });
});

const options = { aiEnabled: true, order: [], visible: {}, wrapReady: false };
const hrefs = (over: Partial<Parameters<typeof moreItems>[0]> = {}) =>
  moreItems({ ...options, ...over }).map((i) => i.href);

describe('android navigation', () => {
  it('has the four routed navigation-bar destinations', () => {
    expect(primaryItems().map((i) => i.label)).toEqual(['Dashboard', 'Tasks', 'Habits', 'Finance']);
  });

  it('reaches every route from the bar or the More sheet exactly once', () => {
    const all = [...primaryItems().map((i) => i.href), ...hrefs()];
    expect([...all].sort()).toEqual(NAV_ITEMS.map((i) => i.href).sort());
  });

  it('follows the user order and visibility, with Settings always last', () => {
    const list = hrefs({ order: ['/sleep', '/notes'], visible: { '/quran': false, '/settings': false } });
    expect(list.slice(0, 2)).toEqual(['/sleep', '/notes']);
    expect(list).not.toContain('/quran');
    expect(list.at(-1)).toBe('/settings');
  });

  it('hides the AI assistant when AI is off', () => {
    expect(hrefs({ aiEnabled: false })).not.toContain('/chat');
  });

  it('lists a hidden Analytics while a wrap is waiting', () => {
    const visible = { '/analytics': false };
    expect(hrefs({ visible })).not.toContain('/analytics');
    expect(hrefs({ visible, wrapReady: true })).toContain('/analytics');
  });

  it('classifies destinations and full-screen routes', () => {
    expect(isPrimaryDestination('/')).toBe(true);
    expect(isPrimaryDestination('/finance')).toBe(true);
    expect(isPrimaryDestination('/settings')).toBe(false);
    expect(showsNavigationBar('/tasks')).toBe(true);
    expect(showsNavigationBar('/chat')).toBe(false);
    expect(showsNavigationBar('/yearly-wrap')).toBe(false);
    expect(showsNavigationBar('/yearly-wrap/2026')).toBe(false);
    expect(showsNavigationBar('/quran')).toBe(true);
  });

  it('titles screens', () => {
    expect(screenTitle('/')).toBe('Dashboard');
    expect(screenTitle('/habits')).toBe('Habits');
    expect(screenTitle('/points')).toBe('Points & Rewards');
    expect(screenTitle('/nope')).toBe('LifeOS');
  });

  it('only lets the page scroller change the app bar', () => {
    const page = { scrollTop: 40, scrollHeight: 2000, clientHeight: 600 };
    expect(scrolledUnderAppBar(page, 600)).toBe(true);
    expect(scrolledUnderAppBar({ ...page, scrollTop: 0 }, 600)).toBe(false);
    // horizontal strip: nothing to scroll vertically
    expect(scrolledUnderAppBar({ scrollTop: 0, scrollHeight: 80, clientHeight: 80 }, 600)).toBeNull();
    // small inner list
    expect(scrolledUnderAppBar({ scrollTop: 10, scrollHeight: 500, clientHeight: 200 }, 600)).toBeNull();
  });
});

describe('a customised navigation bar', () => {
  const bar = (chosen: string[], ai = true) => primaryItems(chosen, ai).map((i) => i.href);

  it('keeps the chosen order', () => {
    expect(bar(['/quran', '/focus', '/tasks', '/notes'])).toEqual(['/quran', '/focus', '/tasks', '/notes']);
  });

  it('drops unusable entries and fills the gaps from the defaults', () => {
    expect(bar(['/settings', '/chat', '/nope', '/notes', '/notes'], false)).toEqual(['/notes', '/dashboard', '/tasks', '/habits']);
  });

  it('moves whatever left the bar into More', () => {
    const more = hrefs({ primary: ['/quran', '/focus', '/tasks', '/notes'] });
    expect(more).toContain('/finance');
    expect(more).not.toContain('/quran');
    expect(isPrimaryDestination('/quran', ['/quran'])).toBe(true);
  });
});
