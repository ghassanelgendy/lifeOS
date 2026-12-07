import { useCallback, useEffect, useMemo, useState } from 'react';
import { createSeenStore } from '../lib/androidSms/dedup';
import { confirmReview, dismissReview, type ReviewDecision } from '../lib/androidSms/reviewActions';
import { smsReviewAvailable, smsReviewStore } from '../lib/androidSms/reviewStorage';
import type { ReviewItem } from '../lib/androidSms/reviewStore';
import { isOnline } from '../lib/offlineSync';
import { useAuth } from './useAuth';
import { withSmsImportLock } from './useAndroidSmsImport';
import { fetchSmsImportContext, useImportSmsTransactions } from './useFinance';

/**
 * The messages waiting for the signed-in owner; `items` is null while loading. Plain state, not
 * React Query: its cache is persisted to localStorage, and these hold the raw SMS.
 */
export function useSmsReviewItems() {
  const { user } = useAuth();
  const userId = user?.id;
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!userId || !smsReviewAvailable()) return;
    let live = true;
    const load = () => {
      smsReviewStore.list(userId).then(
        (next) => {
          if (!live) return;
          setItems(next);
          setFailed(false);
        },
        () => live && setFailed(true),
      );
    };
    load();
    const unsubscribe = smsReviewStore.subscribe(load);
    return () => {
      live = false;
      unsubscribe();
    };
  }, [userId]);

  return { userId, items, failed };
}

export function useSmsReviewActions(userId: string | undefined) {
  const { mutateAsync } = useImportSmsTransactions();
  const deps = useMemo(
    () =>
      userId
        ? {
            userId,
            fetchContext: (from: string, to: string) => fetchSmsImportContext(userId, from, to),
            insert: (rows: Parameters<typeof mutateAsync>[0]) => mutateAsync(rows),
            seen: createSeenStore(window.localStorage, userId),
            store: smsReviewStore,
          }
        : null,
    [userId, mutateAsync],
  );

  const confirm = useCallback(
    async (item: ReviewItem, decision: ReviewDecision) => {
      if (!deps || !isOnline()) throw new Error('offline');
      // Not while an import is running: both check for the same existing row.
      return withSmsImportLock(() => confirmReview(item, decision, deps));
    },
    [deps],
  );
  const dismiss = useCallback(
    async (item: ReviewItem, kind: 'other' | 'declined') => {
      if (deps) await withSmsImportLock(() => dismissReview(item, kind, deps));
    },
    [deps],
  );
  return { confirm, dismiss };
}
