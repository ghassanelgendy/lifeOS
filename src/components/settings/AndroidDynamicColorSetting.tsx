import { Switch } from '../ui/Switch';
import { useDynamicColorStore } from '../../stores/useDynamicColorStore';

/** Settings › Appearance row (rendered in the Android APK only): Material You on/off. */
export function AndroidDynamicColorSetting() {
  const { enabled, supported, setEnabled } = useDynamicColorStore();
  const unsupported = supported === false;
  return (
    <div className="flex items-center justify-between gap-4 pt-2 border-t border-border">
      <div className="min-w-0">
        <p className="font-medium">Wallpaper colours</p>
        <p className="text-sm text-muted-foreground">
          {unsupported ? 'Needs Android 12 or newer' : "Match Material You screens to your phone's wallpaper"}
        </p>
      </div>
      <Switch
        checked={enabled && !unsupported}
        onChange={setEnabled}
        disabled={unsupported}
        label="Wallpaper colours"
        className="min-h-12 min-w-12"
      />
    </div>
  );
}
