import type { SupabaseClient } from '@supabase/supabase-js';
import { keywordMerchant, lookupMerchant, merchantRulePattern } from '../../../supabase/functions/_shared/merchants.ts';
import type { TransactionRule } from '../../../supabase/functions/_shared/smsParsing.ts';
import { historySuggester, type Labelled } from '../suggestFromHistory';
import { isTransferLike, ruleKeyFor } from './learnRule';

export interface RecatRow {
  id: string;
  entity?: string | null;
  description?: string | null;
  source?: string | null;
  type: 'income' | 'expense';
  category: string;
  date: string;
  amount: number;
  transaction_type?: string | null;
}

export interface CategoryChange {
  id: string;
  from: string;
  to: string;
}

export interface Suggestion {
  id: string;
  from: string;
  to: string;
  confidence: number;
  /** Where the suggestion came from. 'history' is a guess from the user's own labels. */
  source: 'rule' | 'merchant' | 'history' | 'repair';
}

export const RECAT_COLUMNS =
  'id,entity,description,source,type,category,date,amount,transaction_type';

const INCOME_CATEGORIES = new Set(['salary', 'freelance', 'investment', 'other_income']);
const HISTORY_PAGE_SIZE = 1000;
const APPLY_CHUNK_SIZE = 100;

export function isRecategorizable(t: RecatRow): boolean {
  if (isTransferLike(t)) return false;
  if (t.transaction_type?.trim().toLowerCase() === 'correction transaction') return false;
  if (t.description?.trim().toLowerCase() === 'correction transaction') return false;
  if (ruleKeyFor(t)?.toLowerCase() === 'quick expense') return false;
  return true;
}

export function matchingPast(
  txs: RecatRow[],
  pattern: string,
  type: string,
  category: string,
): string[] {
  if (!pattern) return [];
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, 'i');
  } catch {
    return [];
  }

  const ids: string[] = [];
  for (const row of txs) {
    if (!isRecategorizable(row)) continue;
    if (row.type !== type) continue;
    if (row.category === category) continue;
    const key = ruleKeyFor(row);
    if (!key || !regex.test(key)) continue;
    ids.push(row.id);
  }
  return ids;
}

export function isDefaultCategory(c: string): boolean {
  return c === 'other_expense' || c === 'other_income';
}

const EXPENSE_LABELS = new Set([
  'food',
  'transport',
  'utilities',
  'entertainment',
  'health',
  'education',
  'shopping',
]);

/**
 * After a manual correction: how to find the other transactions of the same merchant, or null when
 * there is nothing to offer (category unchanged, transfer, quick expense, no merchant name).
 */
export function correctionMatch(
  prev: RecatRow,
  data: { category?: string | null; type?: 'income' | 'expense' },
): { pattern: string; type: 'income' | 'expense'; category: string } | null {
  const category = data.category;
  if (!category || category === prev.category || category === 'ipn' || !isRecategorizable(prev)) return null;
  const key = ruleKeyFor(prev);
  const pattern = key ? merchantRulePattern(key) : null;
  if (!pattern) return null;
  return { pattern, type: data.type ?? prev.type, category };
}

/** The words of a rule pattern, or null for a hand-written expression that is not a plain name. */
export function ruleLabelName(pattern: string): string | null {
  const body = pattern
    .replace(/^\^(?:\\s\*)?/, '')
    .replace(/\$$/, '')
    .split('(?')[0]
    .replace(/\\s\*$/, '')
    .split('[\\s#*._-]*')
    .join(' ');
  const literal = body.replace(/\\[.*+?^${}()|[\]\\]/g, ' ');
  if (/[\\.*+?^${}()|[\]]/.test(literal.replace(/\./g, ' '))) return null;
  return body.replace(/\\(.)/g, '$1').trim() || null;
}

/** What the user has labelled: their expense rules and expense rows with a specific category. */
function expenseLabels(txs: RecatRow[], rules: TransactionRule[]): Labelled[] {
  const labels: Labelled[] = [];
  const ruled = new Set<string>();
  for (const rule of rules) {
    if (rule.type !== 'expense' || !rule.entity_pattern || !EXPENSE_LABELS.has(rule.category)) continue;
    const name = ruleLabelName(rule.entity_pattern);
    if (!name) continue;
    ruled.add(name.toLowerCase());
    labels.push({ name, category: rule.category });
  }
  for (const row of txs) {
    if (row.type !== 'expense' || !EXPENSE_LABELS.has(row.category) || !isRecategorizable(row)) continue;
    const name = ruleKeyFor(row);
    if (name && !ruled.has(name.toLowerCase())) labels.push({ name, category: row.category });
  }
  return labels;
}

export function suggestRecategorizations(
  txs: RecatRow[],
  rules: TransactionRule[],
): Suggestion[] {
  const compiledRules: Array<{ regex: RegExp; category: string; type: 'income' | 'expense' }> = [];
  for (const rule of rules) {
    if (!rule.entity_pattern) continue;
    if (rule.bank || rule.transaction_type) continue;
    try {
      compiledRules.push({
        regex: new RegExp(rule.entity_pattern, 'i'),
        category: rule.category,
        type: rule.type,
      });
    } catch {
      // Ignore rules with invalid regex patterns
    }
  }

  const fromHistory = historySuggester(expenseLabels(txs, rules));

  const suggestions: Suggestion[] = [];
  for (const row of txs) {
    if (!isRecategorizable(row)) continue;

    const isExpenseWithIncomeCategory =
      row.type === 'expense' && INCOME_CATEGORIES.has(row.category);
    if (!isDefaultCategory(row.category) && !isExpenseWithIncomeCategory) continue;

    let to: string | null = null;
    let confidence = 0;
    let source: Suggestion['source'] = 'rule';

    const key = ruleKeyFor(row);
    if (key) {
      const matchedRule = compiledRules.find(
        (rule) => rule.type === row.type && rule.regex.test(key),
      );
      if (matchedRule) {
        to = matchedRule.category;
        confidence = 1;
      } else if (row.type === 'expense') {
        const merchant = lookupMerchant(key) ?? keywordMerchant(key);
        const match = merchant ?? fromHistory(key);
        if (match) {
          to = match.category;
          confidence = match.confidence;
          source = merchant ? 'merchant' : 'history';
        }
      }
    }

    if (to === null && isExpenseWithIncomeCategory) {
      to = 'other_expense';
      confidence = 0.5;
      source = 'repair';
    }

    if (to !== null && to !== row.category) {
      suggestions.push({
        id: row.id,
        from: row.category,
        to,
        confidence,
        source,
      });
    }
  }

  return suggestions;
}

export async function fetchRecatHistory(
  client: Pick<SupabaseClient, 'from'>,
  userId: string,
): Promise<RecatRow[]> {
  const rows: RecatRow[] = [];
  let from = 0;

  while (true) {
    const res = await client
      .from('transactions')
      .select(RECAT_COLUMNS)
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + HISTORY_PAGE_SIZE - 1);

    if (res.error) throw res.error;

    const page = (res.data ?? []) as RecatRow[];
    for (const row of page) {
      rows.push(row);
    }

    if (page.length < HISTORY_PAGE_SIZE) break;
    from += HISTORY_PAGE_SIZE;
  }

  return rows;
}

export function reverseChanges(changes: CategoryChange[]): CategoryChange[] {
  return changes.map((change) => ({
    id: change.id,
    from: change.to,
    to: change.from,
  }));
}

export async function applyCategories(
  client: Pick<SupabaseClient, 'from'>,
  userId: string,
  changes: CategoryChange[],
): Promise<{
  applied: CategoryChange[];
  skipped: CategoryChange[];
  failed: CategoryChange[];
}> {
  const applied: CategoryChange[] = [];
  const skipped: CategoryChange[] = [];
  const failed: CategoryChange[] = [];

  const groups = new Map<string, { from: string; to: string; items: CategoryChange[] }>();
  for (const change of changes) {
    if (change.from === change.to) continue;
    const key = `${change.from}\0${change.to}`;
    let group = groups.get(key);
    if (!group) {
      group = { from: change.from, to: change.to, items: [] };
      groups.set(key, group);
    }
    group.items.push(change);
  }

  for (const group of groups.values()) {
    for (let i = 0; i < group.items.length; i += APPLY_CHUNK_SIZE) {
      const chunk = group.items.slice(i, i + APPLY_CHUNK_SIZE);
      const ids = chunk.map((change) => change.id);

      try {
        const res = await client
          .from('transactions')
          .update({ category: group.to })
          .in('id', ids)
          .eq('user_id', userId)
          .eq('category', group.from)
          .select('id');

        if (res.error) {
          failed.push(...chunk);
          continue;
        }

        const updatedIds = new Set(
          ((res.data ?? []) as Array<{ id: string }>).map((row) => row.id),
        );
        for (const change of chunk) {
          if (updatedIds.has(change.id)) {
            applied.push(change);
          } else {
            skipped.push(change);
          }
        }
      } catch {
        failed.push(...chunk);
      }
    }
  }

  return { applied, skipped, failed };
}
