/**
 * Pools shared templates for review (run through scripts/sms-model/aggregate.ts). A wording is only
 * considered when enough different accounts sent it and they agree; nothing is approved here.
 */
import { normalizeWord } from './features.ts';

export interface SharedRow {
  user_id: string;
  sender: string;
  template: string;
  kind: 'transaction' | 'other' | 'declined';
  direction: 'In' | 'Out' | null;
}

export interface Candidate {
  sender: string;
  template: string;
  kind: SharedRow['kind'];
  direction: SharedRow['direction'];
  users: number;
  /** The owner reads each template and sets this by hand. */
  approved: false;
}

export const MIN_USERS = 5;
export const MIN_AGREEMENT = 0.8;

export function aggregate(rows: SharedRow[], vocabulary: readonly string[]): Candidate[] {
  const known = new Set([...vocabulary, 'at', 'على'].map(normalizeWord));
  // Rows can be inserted through the API by hand, so the wording is checked again here.
  const clean = (template: string) =>
    (template.replace(/\{(?:AMT|BAL|ACC|REF|NUM|PARTY)\}/g, ' ').match(/[A-Za-z]+|[ء-يٱ-ۓ]+|[^\s§.,:()-]/g) ?? []).every(
      (word) => known.has(normalizeWord(word)),
    );

  const groups = new Map<string, Map<string, SharedRow>>();
  for (const row of rows) {
    const key = `${row.sender}\n${row.template}`;
    const votes = groups.get(key) ?? new Map<string, SharedRow>();
    votes.set(row.user_id, row);
    groups.set(key, votes);
  }

  const out: Candidate[] = [];
  for (const votes of groups.values()) {
    if (votes.size < MIN_USERS) continue;
    const tally = new Map<string, SharedRow[]>();
    for (const row of votes.values()) {
      const label = `${row.kind}|${row.direction ?? ''}`;
      tally.set(label, [...(tally.get(label) ?? []), row]);
    }
    const top = [...tally.values()].sort((a, b) => b.length - a.length)[0];
    if (top.length / votes.size < MIN_AGREEMENT || !clean(top[0].template)) continue;
    const { sender, template, kind, direction } = top[0];
    out.push({ sender, template, kind, direction, users: votes.size, approved: false });
  }
  return out;
}
