import type { BackLayer } from './backStack';

/** Decisions for the Android system back button / gesture (used by AndroidBackNavigation). */

export type BackAction = 'close-layer' | 'background' | 'pop' | 'go-start';

/** The screen the app opens on; back there leaves the app. */
export function startDestination(signedIn: boolean, defaultTab: string | undefined): string {
  if (!signedIn) return '/login';
  return defaultTab ? `/${defaultTab}` : '/dashboard';
}

export interface BackState {
  layer: BackLayer | undefined;
  pathname: string;
  /** `null` while auth is still loading: there is nowhere sensible to navigate yet. */
  startPath: string | null;
  /** React Router's position in the history (`history.state.idx`); 0 = nothing to pop. */
  historyIndex: number;
}

export function decideBack({ layer, pathname, startPath, historyIndex }: BackState): BackAction {
  if (layer) return layer.blocking ? 'background' : 'close-layer';
  const path = pathname.replace(/(.)\/+$/, '$1');
  if (startPath === null || path === '/' || path === startPath) return 'background';
  return historyIndex > 0 ? 'pop' : 'go-start';
}
