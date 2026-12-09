import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { RefreshCw } from 'lucide-react';
import { Button } from '../ui';
import { checkAndApplyUpdates } from '../../lib/otaUpdater';

/** Settings › About: look for an over-the-air update right now instead of waiting for the next launch. */
export function CheckForUpdatesButton() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  if (!Capacitor.isNativePlatform()) return null;

  const check = async () => {
    setBusy(true);
    setMessage('Checking for updates…');
    try {
      setMessage((await checkAndApplyUpdates()).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/40">
      <p role="status" className="text-xs text-muted-foreground">{message || 'Fetch the newest app bundle now.'}</p>
      <Button variant="outline" size="sm" onClick={() => void check()} disabled={busy}>
        <RefreshCw size={14} className={busy ? 'animate-spin' : undefined} /> Check for updates
      </Button>
    </div>
  );
}
