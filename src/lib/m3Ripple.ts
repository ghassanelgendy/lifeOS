/**
 * Native Material 3 coordinate-origin touch ripple installer for Android WebView.
 * Attaches a single passive delegated pointerdown listener that renders a bounded
 * 12% content-color ink wave expanding from the exact tap point on interactive elements
 * marked with `.m3-ripple` (Navigation Bar tabs, Top App Bar buttons, Drawer pills, M3 Buttons).
 */
let installed = false;

export function installM3Ripple() {
  if (installed || typeof document === 'undefined') return;
  installed = true;

  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const target = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('.m3-ripple');
      if (!target || target.hasAttribute('disabled')) return;

      const rect = target.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const size = Math.max(rect.width, rect.height) * 2.1;
      const x = e.clientX - rect.left - size / 2;
      const y = e.clientY - rect.top - size / 2;

      const wave = document.createElement('span');
      wave.className = 'm3-ripple-wave';
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${x}px`;
      wave.style.top = `${y}px`;
      target.appendChild(wave);

      wave.addEventListener('animationend', () => wave.remove(), { once: true });
      window.setTimeout(() => {
        if (wave.parentNode) wave.remove();
      }, 520);
    },
    { passive: true, capture: true }
  );
}
