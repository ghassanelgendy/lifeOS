import { Spinner } from './ui/Spinner';

/**
 * Clean full-screen loading spinner shown while auth/session resolves.
 * Matches the instant #boot-splash spinner in index.html for a seamless handoff.
 */
export function LifeLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading"
      className="min-h-screen w-full flex items-center justify-center bg-background overflow-hidden"
    >
      <Spinner size="lg" decorative className="size-[34px] border-[2.5px]" />
    </div>
  );
}
