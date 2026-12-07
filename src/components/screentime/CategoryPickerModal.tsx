import { APP_CATEGORIES, appKeys } from '../../../supabase/functions/_shared/appCategories.ts';
import { categoryLabel } from '../../lib/screentimeCategory';
import { useI18n } from '../../lib/i18n';
import { useUIStore } from '../../stores/useUIStore';
import { Modal } from '../ui/Modal';
import { cn } from '../../lib/utils';

export interface PickerApp {
  app_name: string;
  process_path?: string | null;
  platform: string;
  category: string;
  category_source?: string;
  extraKeys?: string[];
}

function sourceLabel(source?: string): string {
  switch (source) {
    case 'override':
      return 'Chosen by you';
    case 'curated':
      return 'Recognised app';
    case 'os':
      return 'From Android';
    case 'stored':
      return 'From your tracker';
    case 'keyword':
      return 'Guessed from the name';
    case 'history':
      return 'Guessed from your choices';
    default:
      return 'Not recognised';
  }
}

export function CategoryPickerModal({ app, onClose }: { app: PickerApp | null; onClose(): void }) {
  const { lang } = useI18n();
  const setAppCategoryOverride = useUIStore((s) => s.setAppCategoryOverride);

  const keys = app
    ? Array.from(
        new Set([
          ...appKeys({
            appName: app.app_name,
            processPath: app.process_path,
            platform: app.platform,
          }),
          ...(app.extraKeys ?? []),
        ]),
      )
    : [];

  const handleSelect = (category: string) => {
    if (!app) return;
    setAppCategoryOverride(keys, category);
    onClose();
  };

  const handleReset = () => {
    if (!app) return;
    setAppCategoryOverride(keys, null);
    onClose();
  };

  return (
    <Modal isOpen={!!app} onClose={onClose} title="Change category">
      {app ? (
        <div className="space-y-4">
          <div className="space-y-1 text-start">
            <p className="text-base font-semibold text-foreground break-words" data-no-translate>
              {app.app_name}
            </p>
            <p className="text-xs text-muted-foreground">{sourceLabel(app.category_source)}</p>
            <p className="text-xs text-muted-foreground">Applies to all past and future days</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {APP_CATEGORIES.map((c) => {
              const isCurrent = app.category === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={isCurrent}
                  onClick={() => handleSelect(c)}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-start text-sm font-medium transition-colors',
                    isCurrent
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-background text-foreground hover:bg-secondary/60',
                  )}
                >
                  <span data-no-translate>{categoryLabel(c, lang)}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="w-full rounded-lg border border-border bg-secondary/50 px-3 py-2 text-center text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            Reset to automatic
          </button>
        </div>
      ) : null}
    </Modal>
  );
}
