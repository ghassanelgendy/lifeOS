// Opens every screen on a real iPhone in BrowserStack, uses every control it can
// find (and the controls those reveal), and reports what looks broken.
import fs from 'node:fs';
import { Builder, By, Key, until } from 'selenium-webdriver';

const env = process.env;
const local = env.AUDIT_LOCAL === '1'; // run against Chrome on this machine, to test the runner
const base = env.AUDIT_BASE ?? (local ? 'http://127.0.0.1:4173' : 'http://bs-local.com:4173'); // iOS cannot use "localhost" through the tunnel
const device = { deviceName: env.DEVICE ?? 'iPhone 15', osVersion: env.OS_VERSION ?? '17' };
const deadline = Date.now() + Number(env.BUDGET_MINUTES ?? 17) * 60_000;
const reportDir = env.REPORT_DIR ?? 'report';
const maxDepth = Number(env.MAX_DEPTH ?? 3);
const publicRoutes = ['/login', '/signup', '/forgot-password', '/reset-password'];
const appRoutes = ['dashboard', 'tasks', 'quran', 'azkar', 'qadaa', 'weekly-planner', 'focus', 'health', 'habits', 'points', 'calendar', 'notes', 'finance', 'screentime', 'sleep', 'analytics', 'settings', 'chat'].map((r) => '/' + r);
const routes = env.ROUTES ? env.ROUTES.split(',') : [...publicRoutes, ...appRoutes];
const pageScript = fs.readFileSync(new URL('./page.js', import.meta.url), 'utf8');
const longText = 'Supercalifragilisticexpialidocious_without_any_break '.repeat(3) + 'نص عربي طويل جدا لاختبار تجاوز الحقول '.repeat(3);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const oneLine = (e) => String(e.message ?? e).split('\n')[0];

const findings = new Map();
const errors = [];
const coverage = [];
let blockedWrites = 0;
let driver;
let signedIn = false;
let baseline; // localStorage as first seen, so one tap (a language switch) cannot change later screens
const sharedTested = new Set(); // controls in menus and side bars, tested once
fs.mkdirSync(reportDir, { recursive: true });

async function start() {
  const builder = new Builder();
  if (local) {
    const chrome = await import('selenium-webdriver/chrome.js');
    builder.forBrowser('chrome').setChromeOptions(new chrome.Options().addArguments('--headless=new', '--window-size=500,900'));
  } else {
    const { BROWSERSTACK_USERNAME: userName, BROWSERSTACK_ACCESS_KEY: accessKey, BROWSERSTACK_LOCAL_IDENTIFIER: localIdentifier } = env;
    if (!userName || !accessKey) throw new Error('Set BROWSERSTACK_USERNAME and BROWSERSTACK_ACCESS_KEY');
    builder.usingServer('https://hub-cloud.browserstack.com/wd/hub').withCapabilities({
      browserName: 'safari',
      'bstack:options': { ...device, userName, accessKey, local: true, localIdentifier, video: true, idleTimeout: 300, projectName: 'lifeOS', buildName: `ui-audit ${env.GITHUB_RUN_NUMBER ?? 'manual'}`, sessionName: device.deviceName },
    });
  }
  driver = await builder.build();
}

const js = (script, ...args) => driver.executeScript(script, ...args);
const install = async () => {
  if (!(await js('return !!window.__audit'))) throw new Error('write guard missing, refusing to continue');
  await js(`if (!window.__ui) { ${pageScript} }`);
};
const path = async () => new URL(await driver.getCurrentUrl()).pathname;
const list = () => js('return window.__ui.controls().map(({ el, ...c }) => c)');
const element = (id) => js('return window.__ui.controls().find((c) => c.id === arguments[0])?.el ?? null', id);

async function signIn() {
  await driver.get(base + '/login');
  const demo = By.xpath("//button[contains(., 'Try the demo account') or contains(., 'جرّب الحساب التجريبي')]");
  await (await driver.wait(until.elementLocated(demo), 30000)).click();
  await driver.wait(until.urlContains('/dashboard'), 30000);
  signedIn = true;
}

async function load(route) {
  // Put saved settings back (but not the sign-in token) so earlier taps do not carry over.
  if (baseline) {
    await js(`try {
      const saved = new Map(arguments[0]);
      Object.keys(localStorage).filter((k) => !k.startsWith('sb-') && !saved.has(k)).forEach((k) => localStorage.removeItem(k));
      saved.forEach((v, k) => { if (!k.startsWith('sb-')) localStorage.setItem(k, v); });
    } catch {}`, baseline);
  }
  await driver.get(base + route);
  await sleep(2500);
  const now = await path();
  if (appRoutes.includes(route) && now === '/login') {
    await signIn();
    await driver.get(base + route);
    await sleep(2500);
  } else if (publicRoutes.includes(route) && now !== route && signedIn) {
    // Signed-in users are sent away from these screens, so sign out locally.
    await js('localStorage.clear()');
    signedIn = false;
    baseline = undefined;
    await driver.get(base + route);
    await sleep(2500);
  }
  await install();
  // The first-run setup covers every screen. Look at it once, then close it.
  const skip = await js(`return [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Skip setup') ?? null`);
  if (skip) {
    await check(route, ['first-run setup'], 'settled');
    await tap(skip);
    await sleep(1500);
  }
  baseline ??= await js('return Object.entries(localStorage)');
}

async function check(route, steps, moment) {
  const found = await js(`return [...(arguments[0] ? [] : window.__ui.layout()), ...window.__ui.animations()]`, moment === 'moving');
  const state = await js(`const a = window.__audit; return { errors: a.errors.splice(0), blocked: a.blocked, boundary: /something went wrong/i.test(document.body.innerText) }`);
  found.push(...state.errors.map((text) => ({ type: 'javascript-error', element: '', text: text.slice(0, 120) })));
  if (state.boundary) found.push({ type: 'screen-crashed', element: '', text: 'Error screen shown' });
  blockedWrites = Math.max(blockedWrites, state.blocked);
  // A menu or button that appears on many screens is one problem, listed once.
  const key = (f) => [f.type, f.element, f.text].join('|');
  const fresh = found.filter((f) => !findings.has(key(f)));
  if (!fresh.length) return;
  const screen = await path(); // a tap may have moved to another screen
  const shot = `${String(findings.size).padStart(5, '0')}${screen.replace(/\W+/g, '_')}.png`;
  fs.writeFileSync(`${reportDir}/${shot}`, await driver.takeScreenshot(), 'base64');
  for (const f of fresh) findings.set(key(f), { route: screen, steps: steps.join(' → '), shot, ...f });
}

// Set a value the way a user would, so React sees it and validation messages appear.
const setValue = (el, value) => js(`
  const [el, v] = arguments;
  if (el.isContentEditable) { el.textContent = v; }
  else {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : el.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, v);
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
`, el, value);

async function tap(el) {
  await js('arguments[0].scrollIntoView({ block: "center", inline: "nearest" })', el);
  try {
    await el.click();
  } catch {
    await js('arguments[0].click()', el); // covered controls are reported by the layout check
  }
}

async function use(control, route, steps) {
  const el = await element(control.id);
  if (!el) throw new Error('control disappeared');
  const { kind } = control;
  const type = kind.startsWith('input:') ? kind.slice(6) : null;
  const samples = { number: ['999999999999', '-1'], email: ['not-an-email', 'a'.repeat(60) + '@example.com'], date: ['2099-12-31'], time: ['23:59'], 'datetime-local': ['2099-12-31T23:59'], month: ['2099-12'], week: ['2099-W52'], color: ['#ff0000'], range: ['0', '1000000'], url: ['https://example.com/' + 'a'.repeat(120)], tel: ['+999999999999999999'] };

  if (kind === 'select' || (await el.getTagName()) === 'select') {
    const values = await js('return [...arguments[0].options].map((o) => o.value)', el);
    for (const v of values) {
      const current = await element(control.id);
      if (!current) break;
      await setValue(current, v);
      await sleep(300);
      await check(route, [...steps, `= ${v}`], 'settled');
    }
  } else if (['textarea', 'editable'].includes(kind) || (type && !['checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'file'].includes(type))) {
    await tap(el);
    for (const v of samples[type] ?? ['', longText]) {
      const current = await element(control.id);
      if (!current) break;
      await setValue(current, v);
      await sleep(400);
      await check(route, steps, 'settled');
    }
    // Enter submits the form with the bad value; writes are refused by the guard.
    await (await element(control.id))?.sendKeys(Key.ENTER).catch(() => {});
    await sleep(600);
    await check(route, [...steps, 'Enter'], 'settled');
  } else {
    // Tap, look while it is still moving, then again once settled.
    await tap(el);
    await sleep(120);
    await check(route, steps, 'moving');
    await sleep(900);
    await check(route, steps, 'settled');
    if (/checkbox|switch/.test(kind)) {
      const again = await element(control.id);
      if (again) {
        await tap(again);
        await sleep(900);
        await check(route, [...steps, 'toggle back'], 'settled');
      }
    }
  }
}

function skipReason(c, route) {
  if (c.href?.startsWith('/') && new URL(c.href, base).pathname !== route) return 'opens another screen, audited on its own';
  if (c.shared && sharedTested.has(c.id)) return 'same menu control already tested';
  if (c.kind === 'input:file') return 'opens the system file picker';
  if (/sign ?out|log ?out|تسجيل الخروج/i.test(c.label)) return 'would sign out';
  if (/try the demo account|جرّب الحساب التجريبي/i.test(c.label)) return 'would sign in; the tool does that itself';
  if (c.href && /^(https?:|mailto:|tel:)/.test(c.href) && !c.href.startsWith(base)) return 'leaves the app';
  return null;
}

async function crawl(route, routeDeadline) {
  const stats = { route, found: 0, tested: 0, skipped: [], failed: [], untested: 0 };
  coverage.push(stats);
  await load(route);
  if ((await path()) !== route) errors.push(`${route}: redirected to ${await path()}, so it was not audited`);
  if ((await path()) !== route) return;
  await check(route, [], 'settled');

  // Each job is a control plus the taps needed to reveal it.
  const seen = new Set();
  const queue = [];
  const alike = {};
  const discover = async (trail) => {
    for (const c of await list()) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      // Long lists repeat one control many times; three of each show how it behaves.
      if (c.group && (alike[c.group] = (alike[c.group] ?? 0) + 1) > 3) {
        stats.skipped.push(`${c.kind} "${c.label}": repeat of a tested control`);
        continue;
      }
      queue.push({ control: c, trail });
    }
  };
  await discover([]);
  let dirty = false;
  while (queue.length) {
    if (Date.now() > routeDeadline) break;
    const { control, trail } = queue.shift();
    const name = `${control.kind} "${control.label}"`;
    const why = skipReason(control, route);
    if (why) {
      stats.skipped.push(`${name}: ${why}`);
      continue;
    }
    try {
      if (dirty || trail.length) await load(route);
      dirty = true;
      for (const step of trail) {
        const el = await element(step.id);
        if (!el) throw new Error(`could not reopen "${step.label}"`);
        await tap(el);
        await sleep(900);
      }
      const before = await js('return document.body.innerHTML.length');
      await use(control, route, [...trail.map((s) => s.label || s.kind), name]);
      stats.tested++;
      if (control.shared) sharedTested.add(control.id);
      if ((await path()) === route) {
        if (trail.length < maxDepth) await discover([...trail, control]);
        // An untouched screen can be reused without reloading.
        dirty = trail.length > 0 || (await js('return document.body.innerHTML.length')) !== before;
      }
    } catch (e) {
      if (/session|disconnected|write guard/i.test(oneLine(e))) throw e;
      stats.failed.push(`${name}: ${oneLine(e)}`);
      dirty = true;
    } finally {
      stats.found = seen.size;
      stats.untested = queue.length;
    }
  }
}

function writeReport() {
  const cell = (s) => String(s).replace(/[|\n\r<>`]+/g, ' ');
  const all = [...findings.values()];
  const total = (k) => coverage.reduce((n, c) => n + (Array.isArray(c[k]) ? c[k].length : c[k]), 0);
  const missed = routes.filter((r) => !coverage.some((c) => c.route === r));
  // Worst first; small tap targets are real but numerous, so they go last.
  const order = ['screen-crashed', 'javascript-error', 'page-scrolls-sideways', 'off-screen', 'text-cut-off', 'text-spills-out', 'broken-image', 'control-covered', 'animation-stuck', 'ios-zooms-on-focus', 'animation-moves-layout', 'control-without-name', 'tap-target-too-small'];
  all.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  const head = [
    `## UI audit on ${local ? 'local Chrome' : device.deviceName}: ${all.length} problems`,
    '',
    `Controls found ${total('found')}, tested ${total('tested')}, skipped ${total('skipped')}, failed ${total('failed')}, not reached ${total('untested')}. Screens not started: ${missed.join(', ') || 'none'}. Writes blocked in the last session: ${blockedWrites}.`,
    '',
    ...order.map((t) => [t, all.filter((f) => f.type === t).length]).filter(([, n]) => n).map(([t, n]) => `- **${t}**: ${n}`),
    '',
    '| Screen | Found | Tested | Skipped | Failed | Not reached |',
    '|---|---|---|---|---|---|',
    ...coverage.map((c) => `| ${c.route} | ${c.found} | ${c.tested} | ${c.skipped.length} | ${c.failed.length} | ${c.untested} |`),
    '',
    '| Screen | Problem | Element | Text | How to get there | Screenshot |',
    '|---|---|---|---|---|---|',
    ...all.map((f) => `| ${[f.route, f.type, f.element, f.text, f.steps, f.shot].map(cell).join(' | ')} |`),
    '',
    ...errors.map((e) => `- ${cell(e)}`),
  ].join('\n');
  fs.writeFileSync(`${reportDir}/report.md`, head);
  fs.writeFileSync(`${reportDir}/report.json`,JSON.stringify({ device, findings: all, coverage, errors }, null, 2));
  return head;
}

try {
  await start();
  // Signed-out screens first. In each group, look at every screen's content before
  // tapping anything, so all content is checked even if time runs out.
  const groups = [routes.filter((r) => publicRoutes.includes(r)), routes.filter((r) => !publicRoutes.includes(r))];
  let left = routes.length;
  run: for (const group of groups) {
    for (const interact of [false, true]) {
      for (const route of group) {
        if (Date.now() > deadline) break run;
        try {
          if (appRoutes.includes(route) && !signedIn) {
            await signIn();
            baseline = undefined;
          }
          if (interact) {
            // Share the time left between the screens left, so early screens cannot use it all.
            await crawl(route, Date.now() + (deadline - Date.now()) / left--);
          } else {
            await load(route);
            if ((await path()) === route) await check(route, [], 'settled');
          }
        } catch (e) {
          errors.push(`${route}: ${oneLine(e)}`);
          if (/write guard/.test(oneLine(e))) break run;
          // BrowserStack ends long sessions; open a new one and carry on.
          await driver.quit().catch(() => {});
          await start();
          signedIn = false;
          baseline = undefined;
        }
        writeReport();
      }
    }
  }
} catch (e) {
  errors.push(oneLine(e));
} finally {
  await driver?.quit().catch(() => {});
}

const report = writeReport();
if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, report.slice(0, 900_000));
console.log(report);
const incomplete = routes.length !== coverage.length || coverage.some((c) => c.untested || c.failed.length);
process.exit(findings.size || errors.length || incomplete ? 1 : 0);
