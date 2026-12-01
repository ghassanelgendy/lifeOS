import { Check, Download, Trash2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { useMediaDownload } from '../../hooks/useMediaDownload';
import { EXERCISE_DEMO_CACHE } from '../../lib/mediaCache';

/** Saves a group of exercise demos on the device, for a gym with no signal. */
export function OfflineDemos({ label, urls }: { label: string; urls: string[] }) {
  const demos = useMediaDownload(EXERCISE_DEMO_CACHE, urls);
  if (!demos.supported || urls.length === 0) return null;
  const complete = demos.saved === demos.total;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {demos.busy ? (
        <Button type="button" variant="outline" size="sm" onClick={demos.cancel}>
          Stop, {demos.saved} of {demos.total}
        </Button>
      ) : complete ? (
        <span className="flex items-center gap-1.5 text-label text-success">
          <Check size={14} aria-hidden="true" />
          {label}: saved offline
        </span>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => void demos.start()}>
          <Download size={14} />
          {label}
        </Button>
      )}
      {!demos.busy && demos.saved > 0 && (
        <Button type="button" variant="ghost" size="sm" aria-label={`Remove saved demos: ${label}`} onClick={() => void demos.remove()}>
          <Trash2 size={14} />
        </Button>
      )}
      {demos.error && <p role="alert" className="text-caption text-danger">{demos.error}. Try again to continue.</p>}
    </div>
  );
}
