/**
 * Fake Supabase backend for Android demo mode: a `fetch` implementation that answers the subset of
 * PostgREST (`/rest/v1`), GoTrue (`/auth/v1`), Storage and Edge Function calls the app makes, from
 * in-memory fixture tables. It never touches the network. Writes live until the app restarts.
 */
import { buildDemoFixtures, type DemoRow, type DemoTables } from './demoFixtures';
import { createDemoSession, createDemoUser, DEMO_USER_ID } from './demoMode';

type Predicate = (row: DemoRow) => boolean;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

function coerce(raw: string): unknown {
  if (raw === 'null') return null;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
}

function compare(a: unknown, b: string): number {
  if (typeof a === 'number' && !Number.isNaN(Number(b))) return a - Number(b);
  return String(a ?? '').localeCompare(b);
}

function likeToRegex(pattern: string, flags: string): RegExp {
  const esc = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/%/g, '.*');
  return new RegExp(`^${esc}$`, flags);
}

function parseList(v: string): string[] {
  return v.replace(/^[({]|[)}]$/g, '').split(',').map((s) => s.trim().replace(/^"|"$/g, '')).filter((s) => s !== '');
}

/** `op.value` (optionally `not.op.value`) → predicate on `col`. Unknown operators match everything. */
export function parseFilter(col: string, expr: string): Predicate {
  if (expr.startsWith('not.')) {
    const inner = parseFilter(col, expr.slice(4));
    return (row) => !inner(row);
  }
  const dot = expr.indexOf('.');
  const op = dot >= 0 ? expr.slice(0, dot) : expr;
  const value = dot >= 0 ? expr.slice(dot + 1) : '';
  const get = (row: DemoRow) => row[col];
  switch (op) {
    case 'eq': return (r) => String(get(r)) === value || get(r) === coerce(value);
    case 'neq': return (r) => !(String(get(r)) === value || get(r) === coerce(value));
    case 'gt': return (r) => get(r) != null && compare(get(r), value) > 0;
    case 'gte': return (r) => get(r) != null && compare(get(r), value) >= 0;
    case 'lt': return (r) => get(r) != null && compare(get(r), value) < 0;
    case 'lte': return (r) => get(r) != null && compare(get(r), value) <= 0;
    case 'is': {
      const want = coerce(value);
      return (r) => (want === null ? get(r) == null : get(r) === want);
    }
    case 'in': {
      const set = new Set(parseList(value));
      return (r) => set.has(String(get(r)));
    }
    case 'like': return (r) => likeToRegex(value, '').test(String(get(r) ?? ''));
    case 'ilike': return (r) => likeToRegex(value, 'i').test(String(get(r) ?? ''));
    case 'cs': {
      const want = parseList(value);
      return (r) => Array.isArray(get(r)) && want.every((w) => (get(r) as unknown[]).map(String).includes(w));
    }
    case 'ov': {
      const want = parseList(value);
      return (r) => Array.isArray(get(r)) && (get(r) as unknown[]).some((x) => want.includes(String(x)));
    }
    default: return () => true;
  }
}

/** Splits `a.eq.1,and(b.eq.2,c.eq.3)` on top-level commas. */
function splitTopLevel(s: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) parts.push(cur);
  return parts;
}

function parseLogical(kind: 'or' | 'and', body: string): Predicate {
  const preds = splitTopLevel(body.replace(/^\(|\)$/g, '')).map((part): Predicate => {
    const nested = part.match(/^(not\.)?(or|and)\((.*)\)$/);
    if (nested) {
      const p = parseLogical(nested[2] as 'or' | 'and', nested[3]);
      return nested[1] ? (r) => !p(r) : p;
    }
    const dot = part.indexOf('.');
    return parseFilter(part.slice(0, dot), part.slice(dot + 1));
  });
  return kind === 'or' ? (r) => preds.some((p) => p(r)) : (r) => preds.every((p) => p(r));
}

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);

export function buildPredicate(params: URLSearchParams): Predicate {
  const preds: Predicate[] = [];
  params.forEach((value, key) => {
    if (RESERVED.has(key) || key.includes('.')) return; // `.` = embedded-resource filters: ignored
    if (key === 'or' || key === 'and') preds.push(parseLogical(key, value));
    else if (key === 'not.or' || key === 'not.and') {
      const p = parseLogical(key.slice(4) as 'or' | 'and', value);
      preds.push((r) => !p(r));
    } else preds.push(parseFilter(key, value));
  });
  return (row) => preds.every((p) => p(row));
}

function applyOrder(rows: DemoRow[], order: string | null): DemoRow[] {
  if (!order) return rows;
  const keys = order.split(',').map((spec) => {
    const [col, ...mods] = spec.split('.');
    return { col, desc: mods.includes('desc'), nullsFirst: mods.includes('nullsfirst') };
  });
  return [...rows].sort((a, b) => {
    for (const { col, desc, nullsFirst } of keys) {
      const av = a[col];
      const bv = b[col];
      if (av == null && bv == null) continue;
      if (av == null) return nullsFirst ? -1 : 1;
      if (bv == null) return nullsFirst ? 1 : -1;
      const c = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv));
      if (c !== 0) return desc ? -c : c;
    }
    return 0;
  });
}

let idCounter = 0;
function newId(): string {
  idCounter += 1;
  return `de30ffff-0000-4000-8000-${idCounter.toString(16).padStart(12, '0')}`;
}

export interface DemoBackend {
  fetch: typeof fetch;
  tables: DemoTables;
}

export function createDemoBackend(tables: DemoTables = buildDemoFixtures()): DemoBackend {
  const table = (name: string) => (tables[name] ??= []);

  async function readBody(init?: RequestInit): Promise<unknown> {
    if (init?.body == null) return null;
    if (typeof init.body === 'string') {
      try {
        return JSON.parse(init.body);
      } catch {
        return null;
      }
    }
    return null;
  }

  function rest(method: string, name: string, params: URLSearchParams, headers: Headers, body: unknown): Response {
    const rows = table(name);
    const match = buildPredicate(params);
    const prefer = headers.get('Prefer') ?? '';
    const wantsObject = (headers.get('Accept') ?? '').includes('vnd.pgrst.object');
    const returnRep = prefer.includes('return=representation');
    const stamp = new Date().toISOString();

    const respond = (result: DemoRow[], total = result.length, status = 200) => {
      const range = `${result.length ? `0-${result.length - 1}` : '*'}/${total}`;
      if (wantsObject) {
        if (result.length !== 1) {
          return json({ code: 'PGRST116', details: `The result contains ${result.length} rows`, hint: null, message: 'JSON object requested, multiple (or no) rows returned' }, 406);
        }
        return json(result[0], status, { 'Content-Range': range });
      }
      return json(result, status, { 'Content-Range': range });
    };

    if (method === 'GET' || method === 'HEAD') {
      let result = applyOrder(rows.filter(match), params.get('order'));
      const total = result.length;
      const offset = Number(params.get('offset') ?? 0);
      const limit = params.get('limit');
      result = result.slice(offset, limit != null ? offset + Number(limit) : undefined);
      if (method === 'HEAD') return new Response(null, { status: 200, headers: { 'Content-Range': `*/${total}` } });
      return respond(result.map((r) => ({ ...r })), total);
    }

    if (method === 'POST') {
      const input = (Array.isArray(body) ? body : body ? [body] : []) as DemoRow[];
      const upsert = prefer.includes('resolution=merge-duplicates') || prefer.includes('resolution=ignore-duplicates');
      const conflictCols = (params.get('on_conflict') ?? 'id').split(',');
      const out: DemoRow[] = [];
      for (const raw of input) {
        const existing = upsert
          ? rows.find((r) => conflictCols.every((c) => raw[c] !== undefined && String(r[c]) === String(raw[c])))
          : undefined;
        if (existing) {
          if (!prefer.includes('ignore-duplicates')) Object.assign(existing, raw, { updated_at: stamp });
          out.push({ ...existing });
        } else {
          const row: DemoRow = { id: newId(), user_id: DEMO_USER_ID, created_at: stamp, updated_at: stamp, ...raw };
          rows.push(row);
          out.push({ ...row });
        }
      }
      return returnRep ? respond(out, out.length, 201) : new Response(null, { status: 201 });
    }

    if (method === 'PATCH') {
      const patch = (body ?? {}) as DemoRow;
      const out: DemoRow[] = [];
      for (const r of rows) {
        if (match(r)) {
          Object.assign(r, patch, { updated_at: stamp });
          out.push({ ...r });
        }
      }
      return returnRep ? respond(out) : new Response(null, { status: 204 });
    }

    if (method === 'DELETE') {
      const removed = rows.filter(match);
      tables[name] = rows.filter((r) => !match(r));
      return returnRep ? respond(removed.map((r) => ({ ...r }))) : new Response(null, { status: 204 });
    }

    return json({ message: `demo: unsupported ${method}` }, 405);
  }

  function auth(method: string, path: string): Response {
    if (path.startsWith('/user')) return json(createDemoUser());
    if (path.startsWith('/token')) return json(createDemoSession());
    if (path.startsWith('/logout')) return new Response(null, { status: 204 });
    if (path.startsWith('/factors')) return json(method === 'GET' ? [] : {});
    if (path.startsWith('/settings')) return json({ external: { email: true, google: true } });
    return json({});
  }

  const demoFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req = typeof Request !== 'undefined' && input instanceof Request ? input : null;
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url);
    const method = (init?.method ?? req?.method ?? 'GET').toUpperCase();
    const headers = new Headers(init?.headers ?? req?.headers);
    const body = await readBody(init);
    const path = url.pathname;

    if (path.startsWith('/rest/v1/rpc/')) return json(null);
    if (path.startsWith('/rest/v1/')) {
      const name = decodeURIComponent(path.slice('/rest/v1/'.length).split('/')[0]);
      return rest(method, name, url.searchParams, headers, body);
    }
    if (path.startsWith('/auth/v1')) return auth(method, path.slice('/auth/v1'.length));
    if (path.startsWith('/functions/v1/')) return json({ demo: true });
    if (path.startsWith('/storage/v1/')) {
      return method === 'GET' ? json({ message: 'demo: no storage' }, 404) : json({ Key: 'demo/none' });
    }
    return json({ message: 'demo: offline' }, 404);
  };

  return { fetch: demoFetch as typeof fetch, tables };
}

let singleton: DemoBackend | null = null;
/** Lazily-created shared backend (loaded via dynamic import from supabase.ts). */
export function getDemoBackend(): DemoBackend {
  return (singleton ??= createDemoBackend());
}
