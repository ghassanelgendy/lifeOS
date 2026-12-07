import { useState } from 'react';
import { History } from 'lucide-react';
import { useRunSmsImport } from '../../hooks/useAndroidSmsImport';
import { useAuth } from '../../hooks/useAuth';
import { LifeOSAndroidBridge } from '../../lib/androidNativeSession';
import { ensureConsent } from '../../lib/consent';
import { describeSmsImport } from '../../lib/androidSms/importStatus';
import { Button } from '../ui';
import { SmsReviewLink } from '../finance/SmsReviewLink';

const BACKFILL_DAYS = 60;

/** Android only: the explicit, one-time import of bank SMS already in the inbox. */
export function AndroidSmsBackfill({ hasSmsPermission }: { hasSmsPermission: boolean }) {
  const { user } = useAuth();
  const runImport = useRunSmsImport();
  const doneKey = `lifeos_sms_backfill_done_${user?.id ?? ''}`;
  const [done, setDone] = useState(() => window.localStorage.getItem(doneKey) === '1');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const backfill = async () => {
    if (!(await ensureConsent('sms'))) return;
    setBusy(true);
    setMessage('Reading your inbox…');
    try {
      await LifeOSAndroidBridge.backfillSms({ days: BACKFILL_DAYS });
    } catch (error) {
      setMessage(`Could not read the inbox${error instanceof Error ? `: ${error.message}` : '.'}`);
      setBusy(false);
      return;
    }
    // The messages are now queued on the device, so the inbox never needs to be read again.
    window.localStorage.setItem(doneKey, '1');
    setDone(true);
    try {
      setMessage(describeSmsImport(await runImport()));
    } catch {
      setMessage('Upload failed. The messages stay on this phone and are retried when you reopen the app.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="basis-full space-y-1.5">
      <Button
        size="sm"
        variant="outline"
        className="min-h-12 gap-1.5"
        disabled={!user || !hasSmsPermission || busy || done}
        onClick={() => void backfill()}
      >
        <History className="size-3.5" />
        {done ? `Last ${BACKFILL_DAYS} days imported` : `Import last ${BACKFILL_DAYS} days of bank SMS`}
      </Button>
      <p role="status" aria-live="polite" className="text-[11px] text-ink-3">
        {message ??
          (hasSmsPermission
            ? 'Bank SMS are read on this phone. Only the transaction details are uploaded, never the message text.'
            : 'Allow Bank SMS first to import past messages.')}
      </p>
      <SmsReviewLink always />
    </div>
  );
}
