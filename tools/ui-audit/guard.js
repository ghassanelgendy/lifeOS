// Injected by the audit server before any app code. The crawler taps everything,
// including delete and save, against a live backend, so every request that could
// change data is refused here. Only sign-in is let through.
(() => {
  const state = (window.__audit = { blocked: 0, errors: [] });
  const reads = ['GET', 'HEAD', 'OPTIONS'];
  const allowed = (url, method) => {
    const m = String(method || 'GET').toUpperCase();
    if (reads.includes(m)) return true;
    return m === 'POST' && new URL(url, location.href).pathname === '/auth/v1/token';
  };
  const refusal = '{"message":"blocked by UI audit"}';

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.url || String(input);
    if (allowed(url, (init && init.method) || input.method)) return realFetch(input, init);
    state.blocked++;
    return Promise.resolve(new Response(refusal, { status: 403, headers: { 'content-type': 'application/json' } }));
  };

  const open = XMLHttpRequest.prototype.open;
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__blocked = !allowed(url, method);
    return open.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (body) {
    if (!this.__blocked) return send.call(this, body);
    state.blocked++;
    this.dispatchEvent(new ProgressEvent('error'));
  };

  navigator.sendBeacon = () => false;
  // A service worker would send requests from outside this guard.
  if (navigator.serviceWorker) navigator.serviceWorker.register = () => new Promise(() => {});
  // Native dialogs freeze the session. Answer "no".
  window.alert = () => {};
  window.confirm = () => false;
  window.prompt = () => null;
  window.print = () => {};
  window.open = () => null;
  // Speech recognition raises a permission popup that stays on screen for the rest of the run.
  window.SpeechRecognition = window.webkitSpeechRecognition = undefined;
  // Safari hides the clipboard on plain HTTP, which the audit server uses. The app itself has it.
  if (!navigator.clipboard) Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() } });

  window.addEventListener('error', (e) => state.errors.push(`${e.message || 'resource error'} (${String(e.filename || '').split('/').pop()}:${e.lineno || 0})`));
  window.addEventListener('unhandledrejection', (e) => state.errors.push(String((e.reason && e.reason.message) || e.reason)));
})();
