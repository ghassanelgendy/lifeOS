import { useEffect, useState } from 'react';
import { cn } from '../ui/cn';
import type { Exercise } from '../../types/workout';
import { DemoImage } from './DemoImage';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The movement as a loop between its photos. Tap to pause. Gracefully hides failed images. */
function Demo({ name, images }: { name: string; images: string[] }) {
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [frame, setFrame] = useState(0);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const validImages = images.filter((url) => !failed[url]);
  const moving = validImages.length > 1;

  useEffect(() => {
    if (!playing || !moving) return;
    const timer = window.setInterval(() => setFrame((f) => (f + 1) % validImages.length), 900);
    return () => window.clearInterval(timer);
  }, [playing, moving, validImages.length]);

  if (validImages.length === 0) return null;

  return (
    <button
      type="button"
      data-ds
      disabled={!moving}
      onClick={() => setPlaying(!playing)}
      aria-label={moving ? `${playing ? 'Pause' : 'Play'} the ${name} demonstration` : name}
      className="relative block w-full overflow-hidden rounded-card bg-sunken"
    >
      {/* Both photos stay loaded and stacked, so the loop does not flicker. */}
      {validImages.map((url, i) => (
        <DemoImage
          key={url}
          src={url}
          onError={() => setFailed((prev) => ({ ...prev, [url]: true }))}
          className={cn(
            'block w-full max-h-64 object-cover',
            i > 0 && 'absolute inset-0 h-full object-cover',
            i > 0 && frame % validImages.length !== i && 'invisible'
          )}
        />
      ))}
      {moving && (
        <span className="absolute bottom-2 end-2 rounded-pill bg-raised/90 px-3 py-1 text-caption font-semibold text-ink shadow-ds">
          {playing ? 'Pause' : 'Play'}
        </span>
      )}
    </button>
  );
}

function Muscles({ label, names, strong }: { label: string; names: string[]; strong?: boolean }) {
  if (names.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-caption text-ink-3">{label}</span>
      {names.map((name) => (
        <span
          key={name}
          className={cn(
            'rounded-pill border border-separator px-3 py-1 text-caption capitalize',
            strong ? 'bg-sunken font-semibold text-ink' : 'text-ink-2'
          )}
        >
          {name}
        </span>
      ))}
    </div>
  );
}

/** Demonstration, muscles worked and written steps. */
export function ExerciseGuide({ exercise }: { exercise: Exercise }) {
  const images = exercise.image_urls ?? [];
  const steps = exercise.instructions ?? [];
  return (
    <div className="space-y-3">
      {images.length > 0 && <Demo key={exercise.id} name={exercise.name} images={images} />}
      <Muscles label="Works" names={exercise.primary_muscles ?? []} strong />
      <Muscles label="Also" names={exercise.secondary_muscles ?? []} />
      {steps.length > 0 && (
        <details className="rounded-control border border-separator px-3 text-label text-ink-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-ink">
            Technique, {steps.length} {steps.length === 1 ? 'step' : 'steps'}
          </summary>
          <ol className="list-decimal space-y-2 pb-3 ps-5">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
