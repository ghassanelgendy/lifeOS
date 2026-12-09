/**
 * Android APK: hands the SMS queued by the native receiver to the on-device parser on app start,
 * on every resume, and when the native hand-off worker signals new messages. An empty queue makes
 * no network calls. No-op on web, iOS, desktop and demo builds.
 */
import { useCallback, useEffect } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LifeOSAndroidBridge, shouldUseNativeAuthStorage } from '../lib/androidNativeSession';
import { createSeenStore } from '../lib/androidSms/dedup';
import { ingestPendingSms, type SmsIngestResult } from '../lib/androidSms/ingest';
import { smsReviewStore } from '../lib/androidSms/reviewStorage';
import { loadPersonalSmsModel } from '../lib/smsModel';
import { rememberMessages, trustedDirection } from '../lib/smsModel/learning';
import { enableSharingByDefault, flushSamples, retryPendingRevoke } from '../lib/smsModel/sharing';
import { flushCorpusQueue, syncRememberedMessagesToCorpus, uploadCorpusEntries } from '../lib/smsModel/corpus';
import { DEMO_MODE } from '../lib/demo/demoMode';
import { isOnline } from '../lib/offlineSync';
import { useAuth } from './useAuth';
import { fetchSmsHistory, fetchSmsImportContext, useImportSmsTransactions } from './useFinance';

/** Runs are serialised app-wide, so a resume during a backfill can't import a message twice. */
let queue: Promise<unknown> = Promise.resolve();

export function withSmsImportLock<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => undefined);
  return run;
}

function enabled(): boolean {
  return shouldUseNativeAuthStorage(import.meta.env.MODE, Capacitor.getPlatform(), DEMO_MODE);
}

/** Returns a function that drains the queue now; resolves null when it can't run (offline, web). */
export function useRunSmsImport() {
  const { user } = useAuth();
  const userId = user?.id;
  const { mutateAsync } = useImportSmsTransactions();

  return useCallback((): Promise<SmsIngestResult | null> => {
    return withSmsImportLock(async () => {
      if (!userId || !enabled() || !isOnline()) return null;
      // Sharing: finish an earlier opt-out, apply the default, send corrections and corpus entries queued offline.
      void retryPendingRevoke(userId)
        .then(() => enableSharingByDefault(userId))
        .then(() => Promise.all([flushSamples(userId), flushCorpusQueue(userId), syncRememberedMessagesToCorpus(userId)]));
      return ingestPendingSms({
        userId,
        readPending: async (limit) => (await LifeOSAndroidBridge.getPendingSms({ limit })).messages,
        acknowledge: (ids) => LifeOSAndroidBridge.ackSms({ ids }),
        fetchContext: (from, to) => fetchSmsImportContext(userId, from, to),
        insert: (rows) => mutateAsync(rows),
        seen: createSeenStore(window.localStorage, userId),
        review: smsReviewStore,
        trusted: (sender, body, entity) => trustedDirection(userId, sender, body, entity),
        loadModel: () => loadPersonalSmsModel(userId, () => fetchSmsHistory(userId)),
        remember: (messages) => rememberMessages(userId, messages),
        collectCorpus: (entries) => uploadCorpusEntries(userId, entries),
      });
    });
  }, [userId, mutateAsync]);
}

export function useAndroidSmsImport() {
  const runImport = useRunSmsImport();

  useEffect(() => {
    if (!enabled()) return;
    const run = () => {
      // A failure (network, server) leaves the messages queued for the next resume.
      void runImport().catch((error) => console.warn('SMS import failed; will retry', error));
    };
    run();
    const resume = CapacitorApp.addListener('resume', run);
    const pending = LifeOSAndroidBridge.addListener('smsPending', run);
    return () => {
      void resume.then((l) => l.remove());
      void pending.then((l) => l.remove());
    };
  }, [runImport]);
}
