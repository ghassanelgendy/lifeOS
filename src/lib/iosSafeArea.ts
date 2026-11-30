import { Capacitor } from '@capacitor/core';
import { addSystemLog } from './logger';

/** Portrait status bar height in points, by iPhone screen height. */
export function expectedTopInset(screenWidth: number, screenHeight: number): number {
  const long = Math.max(screenWidth, screenHeight);
  const short = Math.min(screenWidth, screenHeight);
  if (short >= 600) return 24; // iPad
  if (long < 780) return 20; // home button
  if (long === 912) return 68;
  if (long === 874 || long === 956) return 62;
  if (long === 852 || long === 932) return 59;
  return 47;
}

function measureTopInset(): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px)';
  document.body.appendChild(probe);
  const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return inset;
}

/**
 * The web view draws behind the status bar and relies on `env(safe-area-inset-top)` to keep clear of
 * the notch. If iOS reports no inset in portrait, reserve the space ourselves (see
 * `html.ios-inset-fallback` in index.ios.css). Does nothing when the reported inset is non-zero.
 */
export function installIosSafeAreaFallback(): () => void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return () => {};
  const root = document.documentElement;
  let logged: string | undefined;

  const apply = () => {
    const inset = measureTopInset();
    const portrait = window.innerHeight >= window.innerWidth;
    const fallback = inset === 0 && portrait ? expectedTopInset(window.screen.width, window.screen.height) : 0;
    root.classList.toggle('ios-inset-fallback', fallback > 0);
    root.style.setProperty('--ios-inset-fallback', `${fallback}px`);
    const message = `Safe area: top inset ${inset}px, fallback ${fallback}px, view ${window.innerWidth}x${window.innerHeight}, screen ${window.screen.width}x${window.screen.height}`;
    if (message !== logged) addSystemLog((logged = message), fallback ? 'warn' : 'info');
  };

  apply();
  // The inset can arrive after the first frame, and changes with rotation.
  const timer = window.setTimeout(apply, 600);
  window.addEventListener('resize', apply);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('resize', apply);
  };
}
