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
}

async function load(route) {
  await driver.get(base + route);
  await sleep(2500);
  if (appRoutes.includes(route) && (await path()) === '/login') {
    await signIn();
    await driver.get(base + route);
    await sleep(2500);
  }
  await install();
}

async function check(route, steps, moment) {
  const found = await js(`return [...(arguments[0] ? [] : window.__ui.layout()), ...window.__ui.animations()]`, moment === 'moving');
  const state = await js(`const a = window.__audit; return { errors: a.errors.splice(0), blocked: a.blocked, boundary: /something went wrong/i.test(document.body.innerText) }`);
  found.push(...state.errors.map((text) => ({ type: 'javascript-error', element: '', text: text.slice(0, 120) })));
  if (state.boundary) found.push({ type: 'screen-crashed', element: '', text: 'Error screen shown' });
  blockedWrites = Math.max(blockedWrites, state.blocked);
  const fresh = found.filter((f) => !findings.has([route, f.type, f.element, f.text].join('|')));
  if (!fresh.length) return;
  const shot = `${String(findings.size).padStart(5, '0')}${route.replace(/\W+/g, '_')}.png`;
  fs.writeFileSync(`${reportDir}/${shot}`, await driver.takeScreenshot(), 'base64');
  for (const f of fresh) findings.set([route, f.type, f.element, f.text].join('|'), { route, steps: steps.join(' → '), shot, ...f });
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

function skipReason(c) {
  if (c.kind === 'input:file') return 'opens the system file picker';
  if (/sign ?out|log ?out|تسجيل الخروج/i.test(c.label)) return 'would sign out';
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
  const discover = async (trail) => {
    for (const c of await list()) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      queue.push({ control: c, trail });
    }
  };
  await discover([]);
  let dirty = false;
  while (queue.length) {
    if (Date.now() > routeDeadline) break;
    const { control, trail } = queue.shift();
    const name = `${control.kind} "${control.label}"`;
    const why = skipReason(control);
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
  const head = [
    `## UI audit on ${local ? 'local Chrome' : device.deviceName}: ${all.length} problems`,
    '',
    `Controls found ${total('found')}, tested ${total('tested')}, skipped ${total('skipped')}, failed ${total('failed')}, not reached ${total('untested')}. Screens not started: ${missed.join(', ') || 'none'}. Writes blocked in the last session: ${blockedWrites}.`,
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
  let signedIn = false;
  for (const [index, route] of routes.entries()) {
    if (Date.now() > deadline) break;
    try {
      if (appRoutes.includes(route) && !signedIn) {
        await signIn();
        signedIn = true;
      }
      // Share the time left between the screens left, so early screens cannot use it all.
      await crawl(route, Date.now() + (deadline - Date.now()) / (routes.length - index));
    } catch (e) {
      errors.push(`${route}: ${oneLine(e)}`);
      if (/write guard/.test(oneLine(e))) break;
      // BrowserStack ends long sessions; open a new one and carry on.
      await driver.quit().catch(() => {});
      await start();
      signedIn = false;
    }
    writeReport();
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
