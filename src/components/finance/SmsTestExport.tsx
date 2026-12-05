import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import type { ReviewItem } from '../../lib/androidSms/reviewStore';
import { buildTestExport } from '../../lib/androidSms/testExport';
import { rememberedSamples } from '../../lib/smsModel/learning';
import { Button, TextArea } from '../ui';

/**
 * Masks the listed and remembered bank messages and shows the exact text. It leaves the phone only
 * when the owner taps Share or Copy; nothing here uses the network.
 */
export function SmsTestExport({ userId, items }: { userId: string; items: ReviewItem[] }) {
  const [text, setText] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const prepare = () => {
    const built = buildTestExport([...items, ...rememberedSamples(userId)]);
    setText(built.count === 0 ? null : built.text);
    setStatus(built.count === 0 ? 'There are no bank messages on this phone to export yet.' : null);
  };

  const share = async () => {
    if (!text) return;
    try {
      if (Capacitor.isNativePlatform()) await Share.share({ title: 'lifeOS SMS test samples', text });
      else if (navigator.share) await navigator.share({ title: 'lifeOS SMS test samples', text });
      else await copy();
    } catch {
      // Closing the share sheet also lands here.
      setStatus('Nothing was shared.');
    }
  };

  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Copied.');
    } catch {
      setStatus('Could not copy. Select the text and copy it yourself.');
    }
  };

  return (
    <section aria-labelledby="sms-export-title" className="min-w-0 space-y-3 rounded-2xl border border-border p-4">
      <h2 id="sms-export-title" className="text-base font-semibold">
        Export test samples
      </h2>
      <p className="text-sm text-muted-foreground">
        Helps test how well lifeOS reads your banks. Names, other words and all digits are replaced on this phone. Nothing
        is sent unless you share it.
      </p>
      <Button variant="outline" className="min-h-12 w-full" onClick={prepare}>
        Prepare test samples
      </Button>
      {text !== null && (
        <>
          <p className="text-xs text-muted-foreground">
            This is exactly what will be shared. Masking can miss something: read it, and delete or edit anything first.
          </p>
          <TextArea
            aria-label="Test samples to share"
            data-no-translate
            dir="ltr"
            spellCheck={false}
            className="h-64 font-mono text-xs"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button className="min-h-12" disabled={!text.trim()} onClick={() => void share()}>
              Share
            </Button>
            <Button variant="outline" className="min-h-12" disabled={!text.trim()} onClick={() => void copy()}>
              Copy
            </Button>
          </div>
        </>
      )}
      <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
        {status}
      </p>
    </section>
  );
}
