/** Where the web app is hosted. Packaged apps use it for anything that needs a real web address. */
export const HOSTED_APP_ORIGIN = 'https://life-os-tan.vercel.app';

/** True in the Windows and Linux desktop app (Tauri). */
export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI__' in window;
}

/**
 * Origin for links that leave the app, such as emailed sign-in links. The desktop app runs on an
 * internal address that no browser can open, so it points them at the hosted site.
 */
export function appOrigin(): string {
  if (typeof window === 'undefined') return '';
  return isDesktopApp() ? HOSTED_APP_ORIGIN : window.location.origin;
}
