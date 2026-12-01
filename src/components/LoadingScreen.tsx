import { LifeLoader } from './LifeLoader';

/** Full-screen loading state shown while auth/session resolves (web + desktop). */
export function LoadingScreen() {
  return <LifeLoader />;
}
