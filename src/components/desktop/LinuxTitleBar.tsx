import { useEffect, useRef, useState } from 'react';
import { Minus, Square, Copy, X } from 'lucide-react';

type ButtonToken = 'close' | 'minimize' | 'maximize';

const DEFAULT_LAYOUT = 'menu:minimize,maximize,close';

function parseLayout(raw: string): { left: ButtonToken[]; right: ButtonToken[] } {
  const isButton = (t: string): t is ButtonToken =>
    t === 'close' || t === 'minimize' || t === 'maximize';
  const [leftRaw = '', rightRaw = ''] = raw.split(':');
  return {
    left: leftRaw.split(',').filter(isButton),
    right: rightRaw.split(',').filter(isButton),
  };
}

/**
 * GNOME's own title bar buttons did not respond for this app, so the Linux desktop window has no
 * native decorations and this bar is the only way to minimize, maximize and close it. It follows the
 * user's GNOME `button-layout` setting for side and order, live: the shell (src-tauri/src/linux.rs)
 * watches the setting and emits `gnome-button-layout-changed`.
 */
export function LinuxTitleBar() {
  const [layout, setLayout] = useState(DEFAULT_LAYOUT);
  const [isMaximized, setIsMaximized] = useState(false);
  const unlistenRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const tauri = (window as any).__TAURI__;
    if (!tauri?.core?.invoke) return;

    let cancelled = false;
    tauri.core
      .invoke('get_gnome_button_layout')
      .then((value: string) => {
        if (!cancelled && value) setLayout(value);
      })
      .catch(() => {});

    tauri.event
      ?.listen('gnome-button-layout-changed', (event: { payload: string }) => {
        if (event.payload) setLayout(event.payload);
      })
      .then((unlisten: () => void) => {
        unlistenRef.current = unlisten;
      })
      .catch(() => {});

    const win = tauri.window?.getCurrentWindow?.();
    win?.isMaximized?.().then((v: boolean) => setIsMaximized(v)).catch(() => {});
    win
      ?.onResized?.(() => {
        win.isMaximized().then(setIsMaximized).catch(() => {});
      })
      .then((unlisten: () => void) => {
        const prevUnlisten = unlistenRef.current;
        unlistenRef.current = () => {
          prevUnlisten?.();
          unlisten();
        };
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unlistenRef.current?.();
    };
  }, []);

  const getWindow = () => (window as any).__TAURI__?.window?.getCurrentWindow?.();

  const { left, right } = parseLayout(layout);

  const renderButton = (token: ButtonToken, key: string) => {
    switch (token) {
      case 'minimize':
        return (
          <button
            key={key}
            type="button"
            aria-label="Minimize"
            className="linux-titlebar-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => getWindow()?.minimize()}
          >
            <Minus size={14} />
          </button>
        );
      case 'maximize':
        return (
          <button
            key={key}
            type="button"
            aria-label={isMaximized ? 'Restore' : 'Maximize'}
            className="linux-titlebar-btn"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => getWindow()?.toggleMaximize()}
          >
            {isMaximized ? <Copy size={12} /> : <Square size={12} />}
          </button>
        );
      case 'close':
        return (
          <button
            key={key}
            type="button"
            aria-label="Close"
            className="linux-titlebar-btn linux-titlebar-btn-close"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => getWindow()?.close()}
          >
            <X size={14} />
          </button>
        );
    }
  };

  return (
    <div className="linux-titlebar" data-tauri-drag-region>
      <div className="linux-titlebar-side" onPointerDown={(e) => e.stopPropagation()}>
        {left.map((t, i) => renderButton(t, `l-${i}`))}
      </div>
      <div className="linux-titlebar-spacer" data-tauri-drag-region />
      <div className="linux-titlebar-side" onPointerDown={(e) => e.stopPropagation()}>
        {right.map((t, i) => renderButton(t, `r-${i}`))}
      </div>
    </div>
  );
}
