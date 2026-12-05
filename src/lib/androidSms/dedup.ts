/**
 * Dedup for on-device SMS imports. A message's identity is (sender, amount, currency,
 * timestamp-minute, reference or last4). The hash is stored in `transactions.processing_notes`
 * so a replay (reinstall, backfill, a second device) finds the existing row, and in a local
 * "seen" list so a transaction the user deleted isn't imported again.
 */

export const SMS_KEY_PREFIX = 'android-sms:';
const SEEN_LIMIT = 4000;

export interface SmsIdentity {
  sender: string;
  amount: number;
  currency: string;
  /** SMS timestamp, epoch ms. */
  timestamp: number;
  account: string | null;
  reference: string | null;
}

export function last4(account: string | null | undefined): string {
  return (account ?? '').replace(/\D/g, '').slice(-4);
}

/** 64-bit FNV-1a, hex. Not cryptographic; it only has to be stable and rarely collide. */
export function fnv1a64(text: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(text)) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

export function smsDedupKey(id: SmsIdentity): string {
  const parts = [
    id.sender.toLowerCase().replace(/\s+/g, ''),
    id.amount.toFixed(2),
    id.currency,
    String(Math.floor(id.timestamp / 60_000)),
    (id.reference ?? '').toLowerCase() || last4(id.account),
  ];
  return SMS_KEY_PREFIX + fnv1a64(parts.join('|'));
}

/** The columns of an existing transaction that dedup looks at. */
export interface ExistingSmsRow {
  amount: number | string;
  date: string;
  time?: string | null;
  type?: string | null;
  direction?: string | null;
  account?: string | null;
  source?: string | null;
  processing_notes?: string | null;
}

export interface DedupCandidate {
  key: string;
  amount: number;
  direction: string;
  account: string | null;
  /** Local YYYY-MM-DD of the SMS. */
  date: string;
  /** HH:mm the row may carry: the SMS arrival time and the time written in the message. */
  times: string[];
}

function dayDistance(a: string, b: string): number {
  return Math.abs(Date.parse(a.slice(0, 10)) - Date.parse(b.slice(0, 10))) / 86_400_000;
}

export function matchesExistingRow(c: DedupCandidate, row: ExistingSmsRow): boolean {
  // Rows this app imported carry the exact key; a different key is a different message.
  if (row.processing_notes?.startsWith(SMS_KEY_PREFIX)) return row.processing_notes === c.key;

  // Rows the process-sms edge function wrote (older APK, iOS Shortcut) have no key. Manual and
  // statement entries are never treated as duplicates.
  if (row.source !== 'sms') return false;
  if (Math.abs(Number(row.amount) - c.amount) > 0.005) return false;
  const direction = row.direction === 'In' || row.direction === 'Out' ? row.direction : row.type === 'income' ? 'In' : 'Out';
  if (direction !== c.direction) return false;
  const a = last4(row.account);
  const b = last4(c.account);
  if (a && b && a !== b) return false;

  // The edge function dates rows by its own (UTC) clock, hence the one-day tolerance.
  if (row.time) return c.times.includes(row.time.slice(0, 5)) && dayDistance(row.date, c.date) <= 1;
  return !!a && a === b && row.date.slice(0, 10) === c.date;
}

export interface SeenStore {
  has(key: string): boolean;
  add(keys: string[]): void;
}

export function createSeenStore(storage: Pick<Storage, 'getItem' | 'setItem'>, userId: string): SeenStore {
  const name = `lifeos_sms_seen_${userId}`;
  const load = (): string[] => {
    try {
      const value: unknown = JSON.parse(storage.getItem(name) ?? '[]');
      return Array.isArray(value) ? (value as string[]) : [];
    } catch {
      return [];
    }
  };
  return {
    has: (key) => load().includes(key),
    add(keys) {
      if (keys.length === 0) return;
      const next = [...new Set([...load(), ...keys])].slice(-SEEN_LIMIT);
      try {
        storage.setItem(name, JSON.stringify(next));
      } catch {
        // Storage full: the database check still prevents duplicates.
      }
    },
  };
}
