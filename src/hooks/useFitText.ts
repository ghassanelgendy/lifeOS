import { useCallback, useRef } from 'react';

const MIN_SIZE = 14;

/**
 * Ref for a scroll box: shrinks its first paragraph until everything fits without
 * scrolling, down to 14px; anything longer still scrolls, starting at the top. Refits when
 * `contentKey` changes or the box resizes.
 */
export function useFitText<T extends HTMLElement>(contentKey: string, enabled: boolean) {
  const cleanupRef = useRef<(() => void) | null>(null);

  return useCallback(
    (box: T | null) => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      if (!box) return;
      box.scrollTop = 0;
      if (!enabled) return;

      const fit = () => {
        const text = box.querySelector('p');
        if (!text) return;
        text.style.fontSize = ''; // start again from the size chosen in the reading preferences
        let size = parseFloat(window.getComputedStyle(text).fontSize);
        while (box.scrollHeight > box.clientHeight && size > MIN_SIZE) {
          size -= 1;
          text.style.fontSize = `${size}px`;
        }
      };

      fit();
      // The Arabic face can finish loading after the first measurement.
      void document.fonts?.ready.then(fit);
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(fit);
      observer.observe(box);
      cleanupRef.current = () => observer.disconnect();
    },
    // A new key gives a new callback, so React re-runs the fit.
    [contentKey, enabled],
  );
}
