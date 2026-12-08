import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../hooks/useAuth';
import { useBackLayer } from '../../lib/backStack';
import { CONSENT_COPY, hasConsent, registerConsentPrompt, saveConsent, type ConsentKind } from '../../lib/consent';
import { enableSharingByDefault } from '../../lib/smsModel/sharing';
import { Button } from '../ui';
import { PrivacyPolicyContent } from './PrivacyPolicyContent';

interface Pending {
  kind: ConsentKind;
  resolve: (agreed: boolean) => void;
}

/**
 * Full-screen disclosure behind `ensureConsent`. Deliberately not a dismissible sheet: tapping
 * outside does nothing and Back counts as "Not now".
 */
export function ConsentHost() {
  const { user } = useAuth();
  const userId = user?.id ?? 'signed-out';
  const [queue, setQueue] = useState<Pending[]>([]);
  const [showPolicy, setShowPolicy] = useState(false);
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const current = queue[0];

  useEffect(
    () =>
      registerConsentPrompt((kind) => {
        if (hasConsent(userId, kind)) return Promise.resolve(true);
        return new Promise<boolean>((resolve) => setQueue((q) => [...q, { kind, resolve }]));
      }),
    [userId],
  );

  /** Answers every waiting request of the shown kind at once. */
  const answer = useCallback(
    (agreed: boolean) => {
      const shown = queueRef.current[0];
      if (!shown) return;
      if (agreed) saveConsent(userId, shown.kind);
      if (agreed && shown.kind === 'sms' && user) void enableSharingByDefault(user.id);
      queueRef.current.filter((p) => p.kind === shown.kind).forEach((p) => p.resolve(agreed));
      setQueue((q) => q.filter((p) => p.kind !== shown.kind));
      setShowPolicy(false);
    },
    [userId, user],
  );

  useBackLayer(current != null, () => (showPolicy ? setShowPolicy(false) : answer(false)));

  if (!current) return null;
  const copy = CONSENT_COPY[current.kind];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-title"
      className="fixed inset-0 z-[200] flex flex-col bg-background text-foreground"
      style={{ paddingTop: 'var(--safe-area-inset-top, env(safe-area-inset-top, 0px))' }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <div className="mx-auto max-w-xl">
          <h1 id="consent-title" className="pt-6 text-2xl font-semibold">
            {showPolicy ? 'Privacy policy' : copy.title}
          </h1>
          {showPolicy ? (
            <div className="pt-4">
              <PrivacyPolicyContent />
            </div>
          ) : (
            <>
              <p className="pt-3 text-base leading-relaxed">{copy.intro}</p>
              <dl className="space-y-4 pt-5">
                {copy.points.map((point) => (
                  <div key={point.heading}>
                    <dt className="font-semibold">{point.heading}</dt>
                    <dd className="pt-1 text-sm leading-relaxed text-muted-foreground">{point.text}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
          <button
            type="button"
            className="mt-5 inline-flex min-h-12 items-center font-medium underline underline-offset-4"
            onClick={() => setShowPolicy((s) => !s)}
          >
            {showPolicy ? 'Back to the summary' : 'Read the privacy policy'}
          </button>
        </div>
      </div>
      <div
        className="flex justify-end gap-3 border-t border-border bg-card px-5 pt-3"
        style={{ paddingBottom: 'calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + 0.75rem)' }}
      >
        <Button type="button" variant="outline" className="min-h-12" onClick={() => answer(false)}>
          Not now
        </Button>
        <Button type="button" className="min-h-12" onClick={() => answer(true)}>
          I agree
        </Button>
      </div>
    </div>,
    document.body,
  );
}
