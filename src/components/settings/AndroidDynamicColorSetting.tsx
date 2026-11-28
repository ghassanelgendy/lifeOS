import { Switch } from '../ui/Switch';
import { useDynamicColorStore } from '../../stores/useDynamicColorStore';

/** Settings › Android row (rendered in the APK only): Material You on/off. */
export function AndroidDynamicColorSetting() {
  const { enabled, supported, setEnabled } = useDynamicColorStore();
  const unsupported = supported === false;
  return (
    <div className="flex min-h-14 items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-m3-body-large">Wallpaper colours</p>
        <p className="text-m3-body-medium text-m3-on-surface-variant">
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
