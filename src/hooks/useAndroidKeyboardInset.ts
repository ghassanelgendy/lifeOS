import { useEffect } from 'react';
import { Keyboard } from '@capacitor/keyboard';
import { isAndroidNative } from '../lib/androidAuth';

/**
 * Android APK keyboard inset manager: sets `html[data-keyboard-open="true"]` and
 * `--keyboard-height` only when the WebView layout viewport did NOT already shrink via
 * `adjustResize`, preventing both hidden textboxes (behind the keyboard) and double-offset gaps.
 */
export function useAndroidKeyboardInset(): void {
  useEffect(() => {
    if (!isAndroidNative() || typeof window === 'undefined') return;

    const root = document.documentElement;
    let baselineHeight = window.innerHeight;
    let keyboardOpen = false;

    const applyHeight = (pluginHeightPx?: number) => {
      const currentHeight = window.innerHeight;
      const vv = window.visualViewport;
      const layoutShrank = baselineHeight > 0 && baselineHeight - currentHeight >= 60;

      if (layoutShrank) {
        // WebView already shrank to fit above the keyboard — never double-offset.
        root.setAttribute('data-keyboard-open', 'true');
        root.style.setProperty('--keyboard-height', '0px');
        return;
      }

      const vvGap = vv ? Math.max(0, Math.round(currentHeight - vv.height - vv.offsetTop)) : 0;
      if (vvGap >= 60) {
        root.setAttribute('data-keyboard-open', 'true');
        root.style.setProperty('--keyboard-height', `${Math.min(vvGap, Math.round(currentHeight * 0.55))}px`);
        return;
      }

      if (pluginHeightPx && pluginHeightPx > 0) {
        const dpr = window.devicePixelRatio || 1;
        const cssPx =
          pluginHeightPx > currentHeight * 0.55
            ? Math.round(pluginHeightPx / dpr)
            : Math.round(pluginHeightPx);
        const clamped = Math.max(0, Math.min(cssPx, Math.round(currentHeight * 0.55)));
        root.setAttribute('data-keyboard-open', 'true');
        root.style.setProperty('--keyboard-height', `${clamped}px`);
      }
    };

    const reset = () => {
      keyboardOpen = false;
      root.removeAttribute('data-keyboard-open');
      root.style.setProperty('--keyboard-height', '0px');
      requestAnimationFrame(() => {
        if (window.innerHeight > baselineHeight) baselineHeight = window.innerHeight;
      });
    };

    const onVisualViewport = () => {
      if (!keyboardOpen) {
        const vv = window.visualViewport;
        const vvGap = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
        if (vvGap >= 60) {
          keyboardOpen = true;
          applyHeight(0);
        } else if (window.innerHeight > baselineHeight) {
          baselineHeight = window.innerHeight;
        }
        return;
      }
      applyHeight(0);
    };

    const willShow = Keyboard.addListener('keyboardWillShow', (info) => {
      keyboardOpen = true;
      requestAnimationFrame(() => applyHeight(info.keyboardHeight));
    });
    const didShow = Keyboard.addListener('keyboardDidShow', (info) => {
      keyboardOpen = true;
      requestAnimationFrame(() => applyHeight(info.keyboardHeight));
    });
    const didHide = Keyboard.addListener('keyboardDidHide', reset);

    window.visualViewport?.addEventListener('resize', onVisualViewport);

    return () => {
      window.visualViewport?.removeEventListener('resize', onVisualViewport);
      void willShow.then((l) => l.remove()).catch(() => {});
      void didShow.then((l) => l.remove()).catch(() => {});
      void didHide.then((l) => l.remove()).catch(() => {});
      reset();
    };
  }, []);
}
