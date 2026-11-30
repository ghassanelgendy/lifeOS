import { ChevronRight, RotateCcw, Search, X } from 'lucide-react';
import type { SettingsNavItem } from '../../routes/Settings.web';
import { UserBlobatar } from '../ui/UserBlobatar';

const CATEGORIES = ['General', 'Personalization', 'Modules', 'System'] as const;
const CARD = 'overflow-hidden rounded-m3-large bg-m3-surface-container-low';
const GROUP = `${CARD} divide-y divide-m3-outline-variant/50`;
const ROW = 'flex min-h-14 w-full items-center gap-4 px-4 py-2 text-start active:bg-m3-on-surface/10';

interface Props {
  items: SettingsNavItem[];
  query: string;
  onQueryChange: (query: string) => void;
  email?: string;
  onOpen: (id: string) => void;
  onTour: () => void;
}

/** The Android app's Settings home: account, search, and one row per section, grouped. */
export function AndroidSettingsList({ items, query, onQueryChange, email, onOpen, onTour }: Props) {
  const searching = query.trim() !== '';
  const account = searching ? undefined : items.find((item) => item.id === 'account');

  const row = ({ id, label, icon: Icon }: SettingsNavItem) => (
    <li key={id}>
      <button type="button" className={ROW} onClick={() => onOpen(id)}>
        <Icon size={22} className="shrink-0 text-m3-on-surface-variant" />
        <span className="min-w-0 flex-1 truncate text-m3-body-large">{label}</span>
        <ChevronRight size={20} className="shrink-0 text-m3-on-surface-variant rtl:rotate-180" aria-hidden />
      </button>
    </li>
  );

  return (
    <div className="space-y-4 text-m3-on-surface">
      <div className="relative">
        <Search size={20} className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 text-m3-on-surface-variant" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          aria-label="Search settings"
          placeholder="Search settings"
          className="h-14 w-full rounded-m3-full bg-m3-surface-container-high ps-12 pe-12 text-m3-body-large outline-none placeholder:text-m3-on-surface-variant focus-visible:ring-2 focus-visible:ring-m3-primary [&::-webkit-search-cancel-button]:hidden"
        />
        {searching && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            aria-label="Clear search"
            className="absolute end-1 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center text-m3-on-surface-variant"
          >
            <X size={20} aria-hidden />
          </button>
        )}
      </div>

      <nav aria-label="Settings sections" className="space-y-4">
        {account && (
          <button type="button" className={`${CARD} ${ROW} py-3`} onClick={() => onOpen(account.id)}>
            <UserBlobatar identifier={email} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-m3-body-large">{account.label}</span>
              {email && <span className="block truncate text-m3-body-medium text-m3-on-surface-variant">{email}</span>}
            </span>
            <ChevronRight size={20} className="shrink-0 text-m3-on-surface-variant rtl:rotate-180" aria-hidden />
          </button>
        )}

        {searching ? (
          items.length > 0 ? (
            <ul className={GROUP}>{items.map(row)}</ul>
          ) : (
            <p className="px-4 text-m3-body-medium text-m3-on-surface-variant">No matching settings</p>
          )
        ) : (
          CATEGORIES.map((category) => {
            const group = items.filter((item) => item.category === category && item.id !== 'account');
            if (group.length === 0) return null;
            return (
              <section key={category}>
                <h2 className="px-4 pb-2 text-m3-title-small text-m3-primary">{category}</h2>
                <ul className={GROUP}>{group.map(row)}</ul>
              </section>
            );
          })
        )}
      </nav>

      {!searching && (
        <button type="button" className={`${CARD} ${ROW}`} onClick={onTour}>
          <RotateCcw size={22} className="shrink-0 text-m3-primary" aria-hidden />
          <span className="text-m3-body-large text-m3-primary">Take 30s Tour</span>
        </button>
      )}
    </div>
  );
}
