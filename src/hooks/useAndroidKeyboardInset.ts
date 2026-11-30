import { useEffect } from 'react';
import { Keyboard } from '@capacitor/keyboard';
import { isAndroidNative } from '../lib/androidAuth';

/**
 * Android APK keyboard inset manager. The window uses `adjustResize`, so the web view already ends
 * at the top of the keyboard and `--keyboard-height` stays 0. It is set only if the visual viewport
 * is measurably covered; the height the Keyboard plugin reports is never applied, because it arrives
 * before the resize and would offset sheets twice. Also sets `html[data-keyboard-open="true"]`.
 */
export function useAndroidKeyboardInset(): void {
  useEffect(() => {
    if (!isAndroidNative() || typeof window === 'undefined') return;

    const root = document.documentElement;

    const measure = () => {
      const vv = window.visualViewport;
      const covered = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
      root.style.setProperty('--keyboard-height', covered >= 60 ? `${covered}px` : '0px');
    };

    const reset = () => {
      root.removeAttribute('data-keyboard-open');
      root.style.setProperty('--keyboard-height', '0px');
    };

    const willShow = Keyboard.addListener('keyboardWillShow', () => {
      root.setAttribute('data-keyboard-open', 'true');
    });
    const didShow = Keyboard.addListener('keyboardDidShow', () => {
      root.setAttribute('data-keyboard-open', 'true');
      measure();
      // The field being typed in stays on screen after the resize.
      const field = document.activeElement;
      if (field?.matches('input, textarea, [contenteditable="true"]')) field.scrollIntoView({ block: 'nearest' });
    });
    const didHide = Keyboard.addListener('keyboardDidHide', reset);
    window.visualViewport?.addEventListener('resize', measure);

    return () => {
      window.visualViewport?.removeEventListener('resize', measure);
      void willShow.then((l) => l.remove()).catch(() => {});
      void didShow.then((l) => l.remove()).catch(() => {});
      void didHide.then((l) => l.remove()).catch(() => {});
      reset();
    };
  }, []);
}
