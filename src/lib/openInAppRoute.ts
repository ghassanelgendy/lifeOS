/** Moves the BrowserRouter to `to` without reloading the page (for code outside the router). */
export function openInAppRoute(to: string): void {
  window.history.pushState(null, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
