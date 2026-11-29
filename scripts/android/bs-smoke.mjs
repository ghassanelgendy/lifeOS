#!/usr/bin/env node
// Real-device smoke test for the lifeOS APK on BrowserStack App Automate.
//
//   node scripts/android/bs-smoke.mjs <apk> [--devices "Google Pixel 8:14.0,Samsung Galaxy S24:14.0"]
//                                     [--routes "/,/tasks"] [--out DIR]
//   node scripts/android/bs-smoke.mjs --demo [--routes "/dashboard,/tasks"]
//     --demo uses the demo-mode APK ($APK_OUT/lifeos-demo-latest.apk, built with
//     `DEMO=1 bash scripts/android/build-apk.sh`): fake signed-in session + fixture data.
//
// For each device: launch the app, confirm it stays in the foreground, switch into the
// Capacitor WebView, confirm the React root rendered real content, visit each route and
// save a screenshot. Exit 0 only if every device passes.
// --back also presses the system back button (signed-out build only; see checkBack).
// --identity also screenshots the recents card (icon) and a cold start (splash, timing permitting).
// --native calls read-only native plugin methods from the WebView (catches R8 stripping in release).
// --offline cuts the device's network, enters the app's "Use offline, no account" mode and
// screenshots each route in light and dark, so signed-in screens render (with no account data).
// With --offline a route may end in "#<px>" (scroll down) or "#regular" (leave the Analytics wrap).
//
// Credentials: BROWSERSTACK_USERNAME / BROWSERSTACK_ACCESS_KEY from the environment or
// from $TOOLCHAIN/secrets/browserstack.env. They are never printed.
import fs from 'node:fs';
import path from 'node:path';

const PKG = 'com.ghassanelgendy.lifeos';
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const demo = args.includes('--demo');
const backTest = args.includes('--back');
const offline = args.includes('--offline');
const identity = args.includes('--identity');
const native = args.includes('--native');
const DEMO_APK = path.join(process.env.APK_OUT || '/mnt/data/lifeos-apk', 'lifeos-demo-latest.apk');
const apk = args.find((a) => a.endsWith('.apk')) || (demo ? DEMO_APK : undefined);
if (!apk || !fs.existsSync(apk)) {
  console.error('usage: bs-smoke.mjs <apk>|--demo [--devices ...] [--routes ...] [--out DIR]');
  if (demo) console.error(`demo APK not found at ${apk} — build it with: DEMO=1 bash scripts/android/build-apk.sh`);
  process.exit(2);
}
const devices = opt('devices', process.env.BS_DEVICES || 'Google Pixel 8:14.0')
  .split(',').map((d) => d.trim()).filter(Boolean).map((d) => {
    const [name, os] = d.split(':');
    return { name, os };
  });
const routes = opt('routes', process.env.BS_ROUTES || '/').split(',').map((r) => r.trim());
const outDir = opt('out', path.join(path.dirname(fs.realpathSync(apk)), 'screens', path.basename(apk, '.apk')));
fs.mkdirSync(outDir, { recursive: true });

function loadCreds() {
  let { BROWSERSTACK_USERNAME: u, BROWSERSTACK_ACCESS_KEY: k } = process.env;
  if (!u || !k) {
    const f = path.join(process.env.TOOLCHAIN || '/mnt/data/toolchain', 'secrets', 'browserstack.env');
    if (fs.existsSync(f)) {
      for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
        const m = line.match(/^(\w+)=(.*)$/);
        if (m?.[1] === 'BROWSERSTACK_USERNAME') u = m[2].trim();
        if (m?.[1] === 'BROWSERSTACK_ACCESS_KEY') k = m[2].trim();
      }
    }
  }
  if (!u || !k) throw new Error('BrowserStack credentials not found');
  return 'Basic ' + Buffer.from(`${u}:${k}`).toString('base64');
}
const AUTH = loadCreds();
const scrub = (s) => String(s).replace(/[A-Za-z0-9]{20}/g, '***'); // never leak keys in errors

async function upload(file) {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(file)]), path.basename(file));
  form.append('custom_id', demo ? 'lifeos-android-demo' : 'lifeos-android');
  const r = await fetch('https://api-cloud.browserstack.com/app-automate/upload', {
    method: 'POST', headers: { Authorization: AUTH }, body: form,
  });
  const j = await r.json();
  if (!j.app_url) throw new Error('upload failed: ' + scrub(JSON.stringify(j)));
  return j.app_url;
}

const HUB = 'https://hub-cloud.browserstack.com/wd/hub';
async function wd(method, p, body) {
  const r = await fetch(HUB + p, {
    method,
    headers: { Authorization: AUTH, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${p.replace(/session\/[^/]+/, 'session/…')} -> ${r.status} ${scrub(JSON.stringify(j.value ?? j)).slice(0, 300)}`);
  return j.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Signed-out check of the system back button (--back): a deep screen without history goes to
// /login, a screen with history pops, and back on /login backgrounds the app without killing it.
async function checkBack(sid, webview, slug, result) {
  const context = (name) => wd('POST', `/session/${sid}/context`, { name });
  const run = (script, args = []) => wd('POST', `/session/${sid}/execute/sync`, { script, args });
  // `reattach` is off when the app is expected to leave the foreground (no WebView to switch to).
  const pressBack = async (reattach = true) => {
    await context('NATIVE_APP');
    await wd('POST', `/session/${sid}/appium/device/press_keycode`, { keycode: 4 });
    await sleep(3000);
    const pkg = await wd('GET', `/session/${sid}/appium/device/current_package`);
    if (reattach) await context(webview);
    return pkg;
  };
  const expectPath = async (label, pkg, want) => {
    const got = await run('return location.pathname;');
    result.checks.push(`back ${label}: package ${pkg}, path ${got}`);
    if (pkg !== PKG || got !== want) throw new Error(`back ${label}: expected ${want} in the app, got ${got} in ${pkg}`);
  };
  const push = (route, idx) =>
    run('const s = { usr: null, key: "bs" + arguments[1], idx: arguments[1] }; history.pushState(s, "", arguments[0]); dispatchEvent(new PopStateEvent("popstate", { state: s }));', [route, idx])
      .then(() => sleep(2000));

  await run('window.__bsAlive = true;'); // still set after resume = the page was not reloaded
  await push('/permissions', 0);
  await expectPath('from a deep screen without history', await pressBack(), '/login');
  await run('history.replaceState({ usr: null, key: "bs0", idx: 0 }, "");');
  await push('/signup', 1);
  await expectPath('with history', await pressBack(), '/login');

  const away = await pressBack(false);
  result.checks.push(`back on the start destination: foreground package ${away}`);
  if (away === PKG) throw new Error('back on the start destination did not leave the app');
  await wd('POST', `/session/${sid}/appium/device/activate_app`, { appId: PKG });
  await sleep(3000);
  const png = await wd('GET', `/session/${sid}/screenshot`);
  const file = path.join(outDir, `${slug}_resumed.png`);
  fs.writeFileSync(file, Buffer.from(png, 'base64'));
  result.screenshots.push(file);
  await context(webview);
  const state = await run('return { path: location.pathname, resumed: window.__bsAlive === true, textLen: document.body.innerText.trim().length };');
  result.checks.push(`resumed: ${JSON.stringify(state)}`);
  if (state.path !== '/login' || state.textLen < 5) throw new Error('app did not resume on /login');
}

// --identity: screenshots the recents card (launcher icon) and a cold start (splash, best effort:
// it may already be gone by the time the screenshot is taken). Runs last, as it restarts the app.
async function captureIdentity(sid, slug, result) {
  await wd('POST', `/session/${sid}/context`, { name: 'NATIVE_APP' });
  const shot = async (name) => {
    const png = await wd('GET', `/session/${sid}/screenshot`);
    const file = path.join(outDir, `${slug}_${name}.png`);
    fs.writeFileSync(file, Buffer.from(png, 'base64'));
    result.screenshots.push(file);
  };
  await wd('POST', `/session/${sid}/appium/device/press_keycode`, { keycode: 187 });
  await sleep(3000);
  await shot('recents');
  await wd('POST', `/session/${sid}/appium/device/press_keycode`, { keycode: 3 });
  await wd('POST', `/session/${sid}/appium/device/terminate_app`, { appId: PKG });
  await sleep(2000);
  const started = wd('POST', `/session/${sid}/appium/device/activate_app`, { appId: PKG });
  for (let i = 1; i <= 4; i++) await shot(`start${i}`);
  await started;
}

// --native: one read-only call per plugin; none needs a permission or a session.
async function checkNative(sid, result) {
  const calls = await wd('POST', `/session/${sid}/execute/async`, {
    script: `const done = arguments[arguments.length - 1];
      const calls = [['App', 'getInfo'], ['Device', 'getInfo'], ['Network', 'getStatus'],
        ['LocalNotifications', 'checkPermissions'], ['Badge', 'isSupported'], ['CapacitorUpdater', 'current'],
        ['LifeOSAndroidBridge', 'getPermissionSnapshot'], ['LifeOSAndroidBridge', 'getSystemPalettes']];
      const timeout = () => new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 5000));
      Promise.all(calls.map(([p, m]) => Promise.race([window.Capacitor.nativePromise(p, m, {}), timeout()])
        .then(() => ({ call: p + '.' + m }), (e) => ({ call: p + '.' + m, error: String(e?.message || e) })))).then(done);`,
    args: [],
  });
  for (const c of calls) result.checks.push(`native ${c.call}: ${c.error || 'ok'}`);
  if (calls.some((c) => c.error)) throw new Error('native plugin call failed');
}

// The network is cut first and verified, so the offline workspace can't send anything to the backend.
async function enterOffline(sid, result) {
  const run = (script) => wd('POST', `/session/${sid}/execute/sync`, { script, args: [] });
  const r = await fetch(`https://api-cloud.browserstack.com/app-automate/sessions/${sid}/update_network.json`, {
    method: 'PUT', headers: { Authorization: AUTH, 'Content-Type': 'application/json' },
    body: JSON.stringify({ networkProfile: 'no-network' }),
  });
  if (!r.ok) throw new Error(`could not cut the network (${r.status})`);
  let online = true;
  for (let i = 0; i < 10 && online; i++) {
    await sleep(2000);
    online = await run('return navigator.onLine;');
  }
  if (online) throw new Error('device still online; not entering offline mode');
  // Once offline, the login screen swaps the quiet "Use offline" link for a notice with its own button.
  await run(`const b = [...document.querySelectorAll('button')].find((el) => /offline/i.test(el.textContent));
    if (!b) throw new Error('no offline button on ' + location.pathname);
    b.click();`);
  await sleep(4000);
  result.checks.push('offline mode entered with the network cut');
}

// Restarts the offline workspace in one theme. The theme goes through the app's own setting (not a
// class toggle), because some screens pick colours in JavaScript.
async function reloadOffline(sid, theme) {
  const run = (script, args = []) => wd('POST', `/session/${sid}/execute/sync`, { script, args });
  // Also skips the permissions screen, first-run wizard and daily hadith, which would cover screens.
  await run(`localStorage.setItem('lifeos_android_permissions_seen:00000000-0000-4000-8000-000000000001', '1');
    localStorage.setItem('quran_hadith_last_shown_v1', String(Date.now()));
    const k = 'lifeos-ui-store'; const s = JSON.parse(localStorage.getItem(k) || '{"state":{},"version":0}');
    Object.assign(s.state, { hasCompletedOnboarding: true, isTourOpen: false, theme: arguments[0] });
    localStorage.setItem(k, JSON.stringify(s)); history.replaceState({}, '', '/dashboard'); location.reload();`, [theme]);
  await sleep(8000);
  if (await run('return navigator.onLine;')) throw new Error('device came back online');
}

async function runDevice(appUrl, dev) {
  const tag = `${dev.name} (Android ${dev.os})`;
  const slug = dev.name.replace(/\W+/g, '-').toLowerCase();
  const result = { device: tag, ok: false, checks: [], screenshots: [] };
  let sid;
  try {
    const caps = {
      platformName: 'android',
      'appium:app': appUrl,
      'appium:automationName': 'UiAutomator2',
      'appium:autoGrantPermissions': false,
      'bstack:options': {
        deviceName: dev.name, osVersion: dev.os,
        projectName: 'lifeOS', buildName: 'android-loop', sessionName: `smoke ${new Date().toISOString()}`,
        idleTimeout: 60,
      },
    };
    let s;
    try {
      s = await wd('POST', '/session', { capabilities: { alwaysMatch: caps } });
    } catch (e) {
      result.infra = true; // BrowserStack refused the session (quota, auth, no device) — not an app failure
      throw e;
    }
    sid = s.sessionId;
    await sleep(12000);

    const pkg = await wd('GET', `/session/${sid}/appium/device/current_package`).catch(() => null);
    result.checks.push(`foreground package: ${pkg}`);
    if (pkg && pkg !== PKG) throw new Error(`app not in foreground (got ${pkg}) — crashed on launch?`);

    let webview = null;
    for (let i = 0; i < 10 && !webview; i++) {
      const ctxs = await wd('GET', `/session/${sid}/contexts`);
      webview = ctxs.find((c) => c === `WEBVIEW_${PKG}`) || (i >= 6 ? ctxs.find((c) => c.startsWith('WEBVIEW')) : null);
      if (!webview) await sleep(2000);
    }
    if (!webview) throw new Error('no WEBVIEW context — WebView never started');
    await wd('POST', `/session/${sid}/context`, { name: webview });
    result.checks.push(`webview: ${webview}`);
    if (native) await checkNative(sid, result);
    if (offline) await enterOffline(sid, result);

    // Offline runs visit every route twice: light, then dark.
    const visits = (offline ? ['light', 'dark'] : [null]).flatMap((theme) => routes.map((spec) => ({ theme, spec })));
    let theme = null;
    for (const visit of visits) {
      if (visit.theme !== theme) {
        theme = visit.theme;
        await reloadOffline(sid, theme);
      }
      // "/azkar#600" = open /azkar, then scroll the page down 600px.
      const [route, scroll] = visit.spec.split('#');
      if (route !== '/') {
        await wd('POST', `/session/${sid}/execute/sync`, {
          script: 'history.pushState({}, "", arguments[0]); dispatchEvent(new PopStateEvent("popstate"));',
          args: [route],
        });
        await sleep(4000);
      }
      if (offline) {
        // Analytics opens on the weekly wrap near weekends; screenshot the regular page too.
        await wd('POST', `/session/${sid}/execute/sync`, {
          script: `if (arguments[0] === 'regular') [...document.querySelectorAll('button')]
              .find((el) => /regular analytics/i.test(el.textContent))?.click();
            const root = document.querySelector('[data-lifeos-scroll-root]');
            if (root) root.scrollTop = Number(arguments[1]);`,
          args: [scroll?.startsWith('regular') ? 'regular' : '', parseInt(scroll, 10) || 0],
        });
        await sleep(1500);
      }
      const info = await wd('POST', `/session/${sid}/execute/sync`, {
        script: `const root = document.getElementById('root');
          return { href: location.href, title: document.title,
                   rootChildren: root ? root.children.length : -1,
                   textLen: (document.body.innerText || '').trim().length,
                   errors: (window.__lifeosErrors || []).slice(0, 3) };`,
        args: [],
      });
      result.checks.push(`${route}: ${JSON.stringify(info)}`);
      if (info.rootChildren <= 0 || info.textLen < 5) throw new Error(`route ${route} rendered blank`);
      await wd('POST', `/session/${sid}/context`, { name: 'NATIVE_APP' });
      const png = await wd('GET', `/session/${sid}/screenshot`);
      const suffix = visit.theme === 'dark' ? '_dark' : '';
      const file = path.join(outDir, `${slug}${visit.spec.replace(/\W+/g, '_')}${suffix}.png`);
      fs.writeFileSync(file, Buffer.from(png, 'base64'));
      result.screenshots.push(file);
      await wd('POST', `/session/${sid}/context`, { name: webview });
    }
    if (backTest) await checkBack(sid, webview, slug, result);
    if (identity) await captureIdentity(sid, slug, result);
    result.ok = true;
  } catch (e) {
    result.error = scrub(e.message);
    if (sid) {
      try {
        await wd('POST', `/session/${sid}/context`, { name: 'NATIVE_APP' }).catch(() => {});
        const png = await wd('GET', `/session/${sid}/screenshot`);
        const file = path.join(outDir, `${slug}_FAILED.png`);
        fs.writeFileSync(file, Buffer.from(png, 'base64'));
        result.screenshots.push(file);
      } catch { /* best effort */ }
    }
  } finally {
    if (sid) {
      await wd('POST', `/session/${sid}/execute/sync`, {
        script: `browserstack_executor: ${JSON.stringify({ action: 'setSessionStatus', arguments: { status: result.ok ? 'passed' : 'failed', reason: (result.error || 'ok').slice(0, 250) } })}`,
        args: [],
      }).catch(() => {});
      await wd('DELETE', `/session/${sid}`).catch(() => {});
    }
  }
  return result;
}

let appUrl;
try {
  appUrl = await upload(apk);
} catch (e) {
  console.log(`[bs-smoke] INFRA: ${scrub(e.message)}`);
  process.exit(3);
}
console.log(`[bs-smoke] uploaded ${path.basename(apk)}; testing on ${devices.length} device(s), routes ${routes.join(' ')}`);
const results = await Promise.all(devices.map((d) => runDevice(appUrl, d)));
fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(results, null, 2));
for (const r of results) {
  console.log(`[bs-smoke] ${r.ok ? 'PASS' : 'FAIL'} ${r.device}${r.error ? ' — ' + r.error : ''}`);
  for (const c of r.checks) console.log(`           ${c}`);
  for (const s of r.screenshots) console.log(`           screenshot: ${s}`);
}
// 0 = all passed, 3 = only BrowserStack infrastructure failures, 1 = the app failed somewhere.
const failed = results.filter((r) => !r.ok);
process.exit(failed.length === 0 ? 0 : failed.every((r) => r.infra) ? 3 : 1);
