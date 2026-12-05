import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { SmsReviewCard } from '../components/finance/SmsReviewCard';
import { SmsTestExport } from '../components/finance/SmsTestExport';
import { PageHeader, SectionLoader } from '../components/ui';
import { useSmsReviewActions, useSmsReviewItems } from '../hooks/useSmsReview';
import type { ReviewDecision } from '../lib/androidSms/reviewActions';
import { smsReviewAvailable } from '../lib/androidSms/reviewStorage';
import type { ReviewItem } from '../lib/androidSms/reviewStore';

function ReviewList() {
  const { userId, items, failed } = useSmsReviewItems();
  const { confirm, dismiss } = useSmsReviewActions(userId);
  const [status, setStatus] = useState<string | null>(null);

  const onConfirm = async (item: ReviewItem, decision: ReviewDecision) => {
    setStatus(null);
    try {
      const outcome = await confirm(item, decision);
      setStatus(outcome === 'added' ? 'Added to Finance.' : 'It was already in Finance, so nothing was added.');
    } catch (error) {
      console.warn('SMS confirmation failed', error);
      setStatus('Could not add it. Check your connection and try again.');
    }
  };

  const onDismiss = async (item: ReviewItem, kind: 'other' | 'declined') => {
    setStatus(null);
    try {
      await dismiss(item, kind);
      setStatus('Removed. Nothing was added.');
    } catch (error) {
      console.warn('SMS dismissal failed', error);
      setStatus('Could not update the list. Try again.');
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-3 pb-28 sm:px-6 sm:pb-12">
      <Link to="/finance" className="inline-flex min-h-12 items-center gap-2 text-sm font-medium text-primary">
        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
        <span>Finance</span>
      </Link>
      <PageHeader
        title="Needs review"
        subtitle="Bank messages lifeOS is not sure about. Nothing is added until you say so. The message text stays on this phone."
      />
      <p role="status" aria-live="polite" className="text-sm font-medium">
        {status}
      </p>
      {failed && (
        <p role="alert" className="text-sm text-destructive">
          Could not open the list. Reopen the app to try again.
        </p>
      )}
      {!failed && items === null && <SectionLoader />}
      {items?.length === 0 && <p className="rounded-2xl border border-border p-4 text-sm">Nothing to review.</p>}
      {items?.map((item) => <SmsReviewCard key={item.id} item={item} onConfirm={onConfirm} onDismiss={onDismiss} />)}
      {userId && items && <SmsTestExport userId={userId} items={items} />}
    </div>
  );
}

/** Android only. */
export default function SmsReview() {
  return smsReviewAvailable() ? <ReviewList /> : <Navigate to="/finance" replace />;
}
