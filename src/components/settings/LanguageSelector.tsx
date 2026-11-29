import { Languages } from 'lucide-react';
import { cn } from '../../lib/utils';
import { LANGUAGE_OPTIONS, useI18n } from '../../lib/i18n';

/**
 * 3-way language & dialect selector (English / Modern Standard Arabic / Egyptian Arabic).
 * Persists in `useUIStore.language`, syncs via `user_app_settings`, and switches RTL live.
 */
export function LanguageSelector() {
  const { lang, setLang, t } = useI18n();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-border">
      <div className="flex items-start gap-3">
        <Languages size={20} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
        <div>
          <p className="font-medium">{t('settings.language')}</p>
          <p className="text-sm text-muted-foreground">{t('settings.languageDesc')}</p>
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label={t('settings.language')}
        className="flex flex-wrap items-center gap-1 p-1 bg-secondary rounded-lg shrink-0"
      >
        {LANGUAGE_OPTIONS.map((opt) => {
          const active = lang === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              role="radio"
              aria-checked={active}
              data-haptic="selection"
              data-no-translate
              onClick={() => setLang(opt.code)}
              className={cn(
                'px-3 py-1.5 rounded text-sm font-medium transition-colors whitespace-nowrap',
                active
                  ? 'bg-background shadow text-foreground font-semibold'
                  : 'hover:bg-background/50 text-muted-foreground',
              )}
            >
              {opt.nativeLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}
