import { isDesktopApp } from '../../lib/platform';
import { useUIStore } from '../../stores/useUIStore';
import { LinuxTitleBar } from './LinuxTitleBar';
import { LinuxWindowResizer } from './LinuxWindowResizer';

/**
 * Window chrome around the whole app. The Linux desktop window has no native decorations, so every
 * screen (including sign-in) needs the title bar and resize handles. Elsewhere this adds nothing.
 */
export function DesktopFrame({ children }: { children: React.ReactNode }) {
  const platformUIOverride = useUIStore((s) => s.platformUIOverride) || 'auto';
  // The window really is undecorated on Linux whatever style the user picked in Settings.
  const ownChrome = isDesktopApp() && /linux/i.test(navigator.userAgent);
  const previewChrome = platformUIOverride === 'linux';

  if (!ownChrome && !previewChrome) return <>{children}</>;

  return (
    <div className="desktop-frame">
      <LinuxTitleBar />
      {ownChrome && <LinuxWindowResizer />}
      <div className="desktop-frame-content">{children}</div>
    </div>
  );
}
