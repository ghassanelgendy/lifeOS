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

    for (const route of routes) {
      if (route !== '/') {
        await wd('POST', `/session/${sid}/execute/sync`, {
          script: 'history.pushState({}, "", arguments[0]); dispatchEvent(new PopStateEvent("popstate"));',
          args: [route],
        });
        await sleep(4000);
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
      const file = path.join(outDir, `${slug}${route.replace(/\W+/g, '_')}.png`);
      fs.writeFileSync(file, Buffer.from(png, 'base64'));
      result.screenshots.push(file);
      await wd('POST', `/session/${sid}/context`, { name: webview });
    }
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
