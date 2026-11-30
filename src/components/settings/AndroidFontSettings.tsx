import { APP_FONT_FAMILIES, APP_FONT_SCALES, type AppFontFamily } from '../../lib/appFont';
import { useUIStore } from '../../stores/useUIStore';
import { cn } from '../../lib/utils';

/** Settings › Appearance rows (APK only): app-wide text size and typeface. */
export function AndroidFontSettings() {
  const { appFontScale, setAppFontScale, appFontFamily, setAppFontFamily } = useUIStore();

  return (
    <div className="space-y-3">
      <div>
        <p id="font-size-label" className="font-medium">Text size</p>
        <div role="group" aria-labelledby="font-size-label" className="mt-2 flex gap-1 rounded-lg bg-secondary p-1">
          {APP_FONT_SCALES.map((percent) => (
            <button
              key={percent}
              type="button"
              aria-pressed={appFontScale === percent}
              onClick={() => setAppFontScale(percent)}
              className={cn(
                'flex-1 rounded px-2 py-1.5 text-sm font-medium tabular-nums transition-colors',
                appFontScale === percent ? 'bg-background text-foreground shadow' : 'text-muted-foreground',
              )}
            >
              {percent}%
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="font-medium">Font</span>
        <select
          value={appFontFamily}
          onChange={(e) => setAppFontFamily(e.target.value as AppFontFamily)}
          className="mt-2 w-full rounded-lg border border-border bg-secondary/50 px-3 py-2 text-foreground"
        >
          {Object.entries(APP_FONT_FAMILIES).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
