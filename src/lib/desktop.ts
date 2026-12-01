/** Bridge to the desktop shell in src-tauri/. Only call these when `isDesktopApp()` is true. */

type Unlisten = () => void;

interface TauriGlobal {
  core: { invoke<T = unknown>(command: string, args?: Record<string, unknown>): Promise<T> };
  event: { listen<T>(event: string, handler: (e: { payload: T }) => void): Promise<Unlisten> };
}

function tauri(): TauriGlobal {
  return (window as unknown as { __TAURI__: TauriGlobal }).__TAURI__;
}

export function openExternal(url: string): Promise<unknown> {
  return tauri().core.invoke('plugin:opener|open_url', { url });
}

export function sendDesktopNotification(title: string, body: string): Promise<unknown> {
  return tauri().core.invoke('send_notification', { title, body });
}

/** `fetch` performed by the shell, so services without CORS headers can be reached. */
export async function desktopFetch(input: string, init?: RequestInit): Promise<Response> {
  const { fetch: nativeFetch } = await import('@tauri-apps/plugin-http');
  return nativeFetch(input, init);
}

/** Calls `onUrl` for the `lifeos://` link that started the app and for every later one. */
export async function listenForDeepLinks(onUrl: (url: string) => void): Promise<Unlisten> {
  const unlisten = await tauri().event.listen<string[]>('deep-link://new-url', (e) => {
    e.payload.forEach(onUrl);
  });
  const launch = await tauri().core.invoke<string[] | null>('plugin:deep-link|get_current');
  launch?.forEach(onUrl);
  return unlisten;
}
