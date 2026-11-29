import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { addSystemLog } from './logger';
import packageJson from '../../package.json';

const CURRENT_VERSION_KEY = 'lifeos_local_ota_version';
const CURRENT_COMMIT_KEY = 'lifeos_local_ota_commit';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const VERSION_URL = `${SUPABASE_URL}/storage/v1/object/public/app-updates/version.json`;

/** True when semver `a` (major.minor.patch) is strictly lower than `b`. Unparseable input is never "older". */
export function isOlderVersion(a: string, b: string): boolean {
  const parse = (v: string) => {
    const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v.trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const pa = parse(a);
  const pb = parse(b);
  if (!pa || !pb) return false;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i];
  }
  return false;
}

function resolveOtaBundleUrl(url: string): string | null {
  const raw = url.trim();
  if (!raw) return null;

  try {
    return new URL(raw, VERSION_URL).toString();
  } catch {
    return null;
  }
}

export async function checkAndApplyUpdates() {
  if (!Capacitor.isNativePlatform()) return;

  try {
    // 1. Always notify CapacitorUpdater that the app booted cleanly.
    await CapacitorUpdater.notifyAppReady();

    // Android ships its own native Android bundle (`vite --mode android`) inside the APK.
    // `app-updates/version.json` currently publishes the iOS bundle — applying it on Android
    // replaces the Android UI with the iOS web bundle and causes reload loops. If an older
    // install already downloaded a non-builtin bundle on Android, reset cleanly back to builtin.
    if (Capacitor.getPlatform() === 'android') {
      try {
        const cur = await CapacitorUpdater.current();
        if (cur?.bundle?.id && cur.bundle.id !== 'builtin') {
          addSystemLog(`OTA check (Android): resetting stale OTA bundle ${cur.bundle.id} back to builtin`, 'warn');
          await CapacitorUpdater.reset();
        }
      } catch {
        // Ignore if current()/reset() is unavailable
      }
      return;
    }

    addSystemLog(`OTA check: VITE_SUPABASE_URL = "${SUPABASE_URL}"`, 'info');

    if (!SUPABASE_URL) {
      addSystemLog('OTA check: VITE_SUPABASE_URL is empty! OTA updates are disabled.', 'warn');
      return;
    }

    // 2. Fetch the version.json from Supabase Storage (iOS)
    addSystemLog(`OTA check: Fetching from ${VERSION_URL}`, 'info');
    const response = await fetch(VERSION_URL, { cache: 'no-store' });
    if (!response.ok) {
      addSystemLog(`OTA check: version.json returned HTTP ${response.status}`, 'error');
      return;
    }

    const latest = await response.json();
    const currentVersion = localStorage.getItem(CURRENT_VERSION_KEY) || packageJson.version;
    const currentCommit = localStorage.getItem(CURRENT_COMMIT_KEY) || '';
    addSystemLog(
      `OTA check: Latest version = ${latest?.version} (${latest?.commit?.slice(0, 7)}), Local = ${currentVersion} (${currentCommit.slice(0, 7)})`,
      'info'
    );

    const isDifferentVersion = latest?.version && latest.version !== currentVersion;
    const isDifferentCommit = latest?.commit && latest.commit !== currentCommit;

    // Never replace the bundle shipped inside this binary with an OLDER published one (a fresh install
    // of a newer native build would otherwise be downgraded to the previous release's web bundle).
    if (latest?.version && isOlderVersion(String(latest.version), packageJson.version)) {
      addSystemLog(
        `OTA check: Published bundle ${latest.version} is older than the installed build ${packageJson.version}. Skipping.`,
        'info'
      );
      return;
    }

    if (latest && latest.url && (isDifferentVersion || isDifferentCommit)) {
      const bundleUrl = resolveOtaBundleUrl(latest.url);
      if (!bundleUrl) {
        addSystemLog(`OTA check: Invalid bundle URL in manifest: ${String(latest.url)}`, 'error');
        return;
      }

      addSystemLog(
        `OTA check: New update found (${latest.version} / ${latest.commit?.slice(0, 7)}). Downloading...`,
        'info'
      );

      // 3. Ensure checksum is present (required by @capgo/capacitor-updater)
      let checksum = latest.checksum ? String(latest.checksum).trim() : '';

      if (!checksum) {
        try {
          addSystemLog('OTA check: Manifest has no checksum, calculating SHA-256 hash from bundle...', 'info');
          const bundleRes = await fetch(bundleUrl);
          if (bundleRes.ok) {
            const buffer = await bundleRes.arrayBuffer();
            const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            checksum = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
            addSystemLog(`OTA check: Computed bundle SHA-256 = ${checksum}`, 'info');
          }
        } catch (hashErr) {
          addSystemLog(`OTA check: Failed to compute fallback checksum: ${String(hashErr)}`, 'warn');
        }
      }

      // 4. Download the zip bundle
      const updateBundle = await CapacitorUpdater.download({
        url: bundleUrl,
        version: latest.version || latest.commit,
        ...(checksum ? { checksum } : {}),
      });
      addSystemLog('OTA check: Download completed. Saving version marker before reloading...', 'info');

      // 5. Persist version & commit BEFORE calling set() because set() reloads the WebView
      // immediately (saving afterwards can get cut off and cause an infinite reload loop).
      const prevVersion = localStorage.getItem(CURRENT_VERSION_KEY);
      const prevCommit = localStorage.getItem(CURRENT_COMMIT_KEY);
      if (latest.version) localStorage.setItem(CURRENT_VERSION_KEY, latest.version);
      if (latest.commit) localStorage.setItem(CURRENT_COMMIT_KEY, latest.commit);

      try {
        await CapacitorUpdater.set({ id: updateBundle.id });
        addSystemLog('OTA check: Update applied successfully. WebView reloading...', 'info');
      } catch (setErr) {
        // Restore markers if applying the bundle failed
        if (prevVersion === null) localStorage.removeItem(CURRENT_VERSION_KEY);
        else localStorage.setItem(CURRENT_VERSION_KEY, prevVersion);
        if (prevCommit === null) localStorage.removeItem(CURRENT_COMMIT_KEY);
        else localStorage.setItem(CURRENT_COMMIT_KEY, prevCommit);
        throw setErr;
      }
    } else {
      addSystemLog(`OTA check: App is up-to-date. (Version: ${currentVersion})`, 'info');
    }
  } catch (err) {
    const errorMsg = err instanceof Error ? `${err.name}: ${err.message}\n${err.stack || ''}` : String(err);
    addSystemLog(`OTA check exception: ${errorMsg}`, 'error');
    console.error('OTA Update check failed:', err);
  }
}
