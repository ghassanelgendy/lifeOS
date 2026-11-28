import { describe, expect, it } from 'vitest';
// The exact JSON ScreenTimePayload.java builds (pinned by ScreenTimePayloadTest on the Java side).
import fixtureRaw from '../../android/app/src/test/resources/screentime-payload.expected.json?raw';
import edgeFunctionSource from '../../supabase/functions/upload-screentime/index.ts?raw';

/**
 * Contract between the Android ScreenTimeWorker and supabase/functions/upload-screentime: every
 * field the worker sends must be one the function actually reads, with the type it expects.
 */
const payload = JSON.parse(fixtureRaw) as Record<string, unknown>;
const apps = payload.apps as Record<string, unknown>[];

/** Key lists from `firstString(item, [...])` / `firstNumber(item, [...])` calls in the function. */
function keysReadBy(fn: 'firstString' | 'firstNumber', target: string): Set<string> {
  const re = new RegExp(`${fn}\\(${target},\\s*\\[([^\\]]*)\\]`, 'g');
  const keys = new Set<string>();
  for (const m of edgeFunctionSource.matchAll(re)) {
    for (const k of m[1].matchAll(/'([^']+)'/g)) keys.add(k[1]);
  }
  return keys;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

describe('Android screen-time payload ↔ upload-screentime', () => {
  it('root fields match what the function requires', () => {
    expect(payload.user_id).toMatch(UUID);
    expect(edgeFunctionSource).toContain('uuidRegex');
    expect(payload.platform).toBe('android');
    // 'mobile' → cumulative max() merge (so delta uploads never shrink rows) and phone time on the dashboard
    expect(payload.source).toBe('mobile');
    expect(edgeFunctionSource).toMatch(/source === 'mobile'/);
    expect(payload.is_cumulative).toBe(true);
    expect(edgeFunctionSource).toContain('payload.is_cumulative === true');
    expect(payload.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(payload.upload_date).toBe(payload.date);
    expect(payload.upload_time).toMatch(/^\d{2}:\d{2}$/);
    expect(typeof payload.device_id).toBe('string');
    expect(Number.isInteger(payload.total_apps)).toBe(true);
    expect(keysReadBy('firstNumber', 'payloadRecord')).toContain('total_apps');
    expect(Array.isArray(apps) && apps.length > 0).toBe(true);
  });

  it('every app field is read by the function with the right type', () => {
    const stringKeys = keysReadBy('firstString', 'item');
    const numberKeys = keysReadBy('firstNumber', 'item');
    expect(stringKeys.has('app_name')).toBe(true);
    expect(numberKeys.has('total_time_seconds')).toBe(true);

    for (const app of apps) {
      for (const [key, value] of Object.entries(app)) {
        if (typeof value === 'string') {
          expect(stringKeys, `function never reads app.${key}`).toContain(key);
        } else {
          expect(numberKeys, `function never reads app.${key}`).toContain(key);
          expect(Number.isInteger(value) && (value as number) >= 0).toBe(true);
        }
      }
      for (const ts of ['first_seen_at', 'last_seen_at', 'last_active_at']) {
        if (ts in app) expect(app[ts]).toMatch(ISO_UTC);
      }
      // a website-shaped key would route the item to the website table
      expect(app).not.toHaveProperty('domain');
      expect(app).not.toHaveProperty('url');
    }
  });
});
