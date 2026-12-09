/// <reference lib="webworker" />

import { cleanupOutdatedCaches, precacheAndRoute, createHandlerBoundToURL } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';
import { registerRoute, NavigationRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<{ url: string; revision?: string }> };

// Take control and activate immediately
self.skipWaiting();
clientsClaim();

// Precaching (manifest injected by vite-plugin-pwa)
// Store manifest in variable - Workbox injectManifest expects exactly ONE occurrence of self.__WB_MANIFEST
const manifest = self.__WB_MANIFEST;
precacheAndRoute(manifest);
cleanupOutdatedCaches();

// App-shell style navigation: serve cached index.html for all navigations, so the SPA loads offline.
// Exclude API routes so they can still go to network when online.
// In dev, the manifest may be empty and '/index.html' won't be precached, which would make
// createHandlerBoundToURL throw. Guard on presence of index.html before registering.
const hasIndexHtml = manifest.some(
  (entry) => entry.url === 'index.html' || entry.url === '/index.html'
);

if (hasIndexHtml) {
  const appShellHandler = createHandlerBoundToURL('/index.html');
  const navigationRoute = new NavigationRoute(appShellHandler, {
    denylist: [/^\/api\//],
  });
  registerRoute(navigationRoute);
}

// The Quran recitation runtime (~28 MB) is too large to precache; keep it after the first use so
// recitation still starts offline. The file name is content-hashed, so a cached copy never goes stale.
registerRoute(
  ({ url }) => url.origin === self.location.origin && /\/ort-wasm[^/]*\.wasm$/.test(url.pathname),
  async ({ request }) => {
    const cache = await caches.open('ort-runtime');
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    // A missing asset is rewritten to index.html with status 200, so check the type before caching.
    if (response.ok && !response.headers.get('content-type')?.includes('text/html')) {
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  },
);

// Background sync stub: when supported, we can register a sync from the app
// and react here. For now, we just listen for a named sync event and nudge
// clients to run their own processOfflineQueue (so logic stays in app bundle).
self.addEventListener('sync', (event: SyncEvent) => {
  if (event.tag !== 'lifeos-sync-offline-queue') return;
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of clients) {
        client.postMessage({ type: 'LIFEOS_SYNC_OFFLINE_QUEUE' });
      }
    })()
  );
});

// --- Push notifications (tasks, habits, prayers) ---

const NOTIFICATION_ACTIONS = [
  { action: 'done', title: 'Done' },
  { action: 'skip', title: 'Skip' },
] as const;

self.addEventListener('push', (event: PushEvent) => {
  if (!event.data) return;

  let payload: {
    taskId?: string;
    habitId?: string;
    prayerHabitId?: string;
    date?: string;
    kind?: string;
    title?: string;
    body?: string;
    prayerName?: string;
    calendarEventId?: string;
    isCustom?: boolean;
    reportType?: 'weekly' | 'monthly';
    route?: string;
    url?: string;
  } = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: event.data.text() || 'Task reminder' };
  }

  const taskId = payload.taskId ?? '';
  const habitId = payload.habitId ?? '';
  const prayerHabitId = payload.prayerHabitId ?? '';
  const date = payload.date ?? '';
  const reportType = payload.reportType ?? '';
  const route = payload.route ?? payload.url ?? '';
  const isPrayer = !!payload.prayerName;
  const isHabit = !isPrayer && (payload.kind === 'habit' || !!habitId);
  const isCalendar = !!payload.calendarEventId;
  const isReport = !!reportType;
  const isCustom = !!payload.isCustom || isCalendar || isHabit || isReport;

  const notificationTitle = isPrayer 
    ? (payload.title ?? `Time to pray ${payload.prayerName}`) 
    : isReport
    ? (payload.title ?? `${reportType === 'monthly' ? 'Monthly' : 'Weekly'} Report Ready`)
    : isHabit
    ? (payload.title ?? 'Habit reminder')
    : isCustom 
    ? (payload.title ?? 'lifeOS') 
    : 'lifeOS';
    
  const body = isPrayer 
    ? (payload.body ?? '') 
    : isReport
    ? (payload.body ?? '')
    : isHabit
    ? (payload.body ?? '')
    : isCustom 
    ? (payload.body ?? '') 
    : `Ready to "${payload.title ?? 'Task'}"`;

  const supportsDoneSkip = (!!taskId && !isCalendar && !isReport) || (isHabit && !!habitId) || (isPrayer && !!prayerHabitId);

  event.waitUntil(
    self.registration.showNotification(notificationTitle, {
      body: body || undefined,
      tag: isPrayer 
        ? `prayer-${payload.prayerName}-${Date.now()}` 
        : isCalendar 
        ? `calendar-${payload.calendarEventId}-${Date.now()}` 
        : isHabit
        ? `habit-${habitId}-${Date.now()}`
        : isReport
        ? `report-${reportType}-${Date.now()}`
        : (taskId || `task-${Date.now()}`),
      renotify: true,
      requireInteraction: false,
      data: {
        taskId,
        habitId,
        prayerHabitId,
        date,
        prayerName: payload.prayerName,
        calendarEventId: payload.calendarEventId,
        reportType,
        title: payload.title,
        route,
      },
      actions: supportsDoneSkip ? [...NOTIFICATION_ACTIONS] : [],
      icon: '/web-app-manifest-192x192.png',
    })
  );
});

self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();

  const { taskId, habitId, prayerHabitId, date, calendarEventId, prayerName, reportType, route } = event.notification.data ?? {};
  const action = event.action === 'done' || event.action === 'skip' ? event.action : '';

  const fallbackRoute = reportType
    ? '/analytics'
    : taskId
      ? '/tasks'
      : habitId || prayerName
        ? '/habits'
        : calendarEventId
          ? '/calendar'
          : '/dashboard';

  const url = new URL(route || fallbackRoute, self.location.origin);

  if (action === 'done' || action === 'skip') {
    if (prayerName && prayerHabitId) {
      url.searchParams.set('notifEntity', 'prayer');
      url.searchParams.set('notifAction', action);
      url.searchParams.set('notifId', prayerHabitId);
      if (habitId) url.searchParams.set('notifHabitId', habitId);
      if (date) url.searchParams.set('notifDate', date);
    } else if (habitId) {
      url.searchParams.set('notifEntity', 'habit');
      url.searchParams.set('notifAction', action);
      url.searchParams.set('notifId', habitId);
      if (date) url.searchParams.set('notifDate', date);
    } else if (taskId) {
      url.searchParams.set('notifEntity', 'task');
      url.searchParams.set('notifAction', action);
      url.searchParams.set('notifId', taskId);
    }
  } else {
    if (taskId && !route) url.searchParams.set('taskId', taskId);
    if (habitId && !route) url.searchParams.set('habitId', habitId);
    if (calendarEventId && !route) url.searchParams.set('calendarEventId', calendarEventId);
    if (prayerName && !route) url.searchParams.set('prayerName', prayerName);
  }

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const existing = windowClients.find((c) => c.url.startsWith(self.location.origin));
      if (existing) {
        await existing.focus();
        (existing as WindowClient).navigate?.(url.toString());
      } else {
        await self.clients.openWindow(url.toString());
      }
    })()
  );
});
