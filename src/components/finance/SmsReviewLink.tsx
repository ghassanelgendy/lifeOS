import { ChevronRight, MessageSquareWarning } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useSmsReviewItems } from '../../hooks/useSmsReview';
import { smsReviewAvailable } from '../../lib/androidSms/reviewStorage';

interface Props {
  /** Show the way in even when nothing is waiting (settings). */
  always?: boolean;
}

function ReviewLink({ always }: Props) {
  const { items, failed } = useSmsReviewItems();
  const count = items?.length ?? 0;
  if (!always && count === 0 && !failed) return null;
  return (
    <Link
      to="/sms-review"
      className="flex min-h-12 items-center gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm font-medium"
    >
      <MessageSquareWarning className="size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        {count === 0 ? 'Bank messages to review' : count === 1 ? '1 bank message needs your review' : `${count} bank messages need your review`}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden />
    </Link>
  );
}

/** Android only: the way to the SMS review list. Renders nothing elsewhere. */
export function SmsReviewLink(props: Props) {
  const routed = useInRouterContext();
  return routed && smsReviewAvailable() ? <ReviewLink {...props} /> : null;
}
