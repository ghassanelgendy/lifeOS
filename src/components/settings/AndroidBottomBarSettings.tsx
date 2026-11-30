import { ArrowDown, ArrowUp } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { ANDROID_PRIMARY_HREFS, primaryItems } from '../../lib/androidNav';
import { NAV_ITEMS } from '../navItems';

const ICON_BUTTON =
  'flex size-12 shrink-0 items-center justify-center rounded-m3-full text-m3-on-surface-variant active:bg-m3-on-surface/10 disabled:opacity-30';

/** Choose and order the four destinations on the Android navigation bar. "More" is always last. */
export function AndroidBottomBarSettings() {
  const chosen = useUIStore((s) => s.androidNavItems);
  const setChosen = useUIStore((s) => s.setAndroidNavItems);
  const aiEnabled = useUIStore((s) => s.aiEnabled);
  const bar = primaryItems(chosen, aiEnabled).map((item) => item.href);
  const options = NAV_ITEMS.filter((item) => item.href !== '/settings' && (aiEnabled || item.href !== '/chat'));

  /** Puts `href` in a slot; if it is already on the bar, the two swap places. */
  const place = (slot: number, href: string) => {
    const next = [...bar];
    const from = next.indexOf(href);
    if (from !== -1) next[from] = next[slot];
    next[slot] = href;
    setChosen(next);
  };

  return (
    <section
      id="settings-bottombar"
      aria-labelledby="settings-bottombar-title"
      className="overflow-hidden rounded-m3-medium bg-m3-surface-container-low text-m3-on-surface"
    >
      <h2 id="settings-bottombar-title" className="px-4 pt-4 text-m3-title-medium">
        Bottom bar
      </h2>
      <p className="px-4 pt-1 pb-2 text-m3-body-medium text-m3-on-surface-variant">
        Pick four pages and their order. More stays last and holds everything else.
      </p>
      <ol className="px-2">
        {bar.map((href, slot) => (
          <li key={slot} className="flex items-center gap-1 py-1">
            <select
              aria-label={`Position ${slot + 1}`}
              value={href}
              onChange={(e) => place(slot, e.target.value)}
              className="h-12 min-w-0 flex-1 rounded-m3-small border border-m3-outline bg-m3-surface-container-low px-3 text-m3-body-large"
            >
              {options.map((item) => (
                <option key={item.href} value={item.href}>
                  {item.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={ICON_BUTTON}
              disabled={slot === 0}
              onClick={() => place(slot - 1, href)}
              aria-label={`Move position ${slot + 1} up`}
            >
              <ArrowUp size={20} aria-hidden />
            </button>
            <button
              type="button"
              className={ICON_BUTTON}
              disabled={slot === bar.length - 1}
              onClick={() => place(slot + 1, href)}
              aria-label={`Move position ${slot + 1} down`}
            >
              <ArrowDown size={20} aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="mx-4 mt-1 mb-3 min-h-12 text-m3-label-large text-m3-primary"
        onClick={() => setChosen([...ANDROID_PRIMARY_HREFS])}
      >
        Reset to default
      </button>
    </section>
  );
}
