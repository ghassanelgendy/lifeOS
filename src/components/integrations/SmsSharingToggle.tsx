import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { isAndroidNative } from '../../lib/androidAuth';
import { ensureConsent, hasConsent } from '../../lib/consent';
import { disableSharing, enableSharing, SHARING_CHANGED } from '../../lib/smsModel/sharing';

/** Android only, on by default after bank SMS consent: share redacted wording of corrected bank messages. */
export function SmsSharingToggle() {
  const { user } = useAuth();
  const [on, setOn] = useState(() => !!user && hasConsent(user.id, 'smsSharing'));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const sync = () => setOn(!!user && hasConsent(user.id, 'smsSharing'));
    window.addEventListener(SHARING_CHANGED, sync);
    return () => window.removeEventListener(SHARING_CHANGED, sync);
  }, [user]);

  if (!user || !isAndroidNative()) return null;

  const change = async (next: boolean) => {
    setBusy(true);
    setFailed(false);
    if (!next) {
      setOn(false);
      await disableSharing(user.id);
    } else if (await ensureConsent('smsSharing')) {
      const ok = await enableSharing(user.id);
      setOn(ok);
      setFailed(!ok);
    }
    setBusy(false);
  };

  return (
    <div className="basis-full space-y-1">
      <label className="flex min-h-12 items-center gap-2 text-sm">
        <input type="checkbox" checked={on} disabled={busy} onChange={(e) => void change(e.target.checked)} />
        <span>Share corrected messages (redacted) to improve SMS reading</span>
      </label>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          Could not turn sharing on. Try again.
        </p>
      )}
    </div>
  );
}
