import type { SupabaseClient } from '@supabase/supabase-js';
import { merchantRulePattern } from '../../../supabase/functions/_shared/merchants.ts';
import type { Transaction } from '../../types/schema';

export function ruleKeyFor(tx: {
  entity?: string | null;
  description?: string | null;
  source?: string | null;
}): string | null {
  const entity = tx.entity?.trim();
  if (entity) return entity;
  if (tx.source === 'api') {
    const description = tx.description?.trim();
    if (description) return description;
  }
  return null;
}

export function isTransferLike(tx: {
  transaction_type?: string | null;
  category?: string | null;
  entity?: string | null;
}): boolean {
  if (tx.transaction_type && /\bipn\b|transfer/i.test(tx.transaction_type)) return true;
  if (tx.category === 'ipn') return true;
  if (tx.entity?.startsWith('User ')) return true;
  return false;
}

export async function saveLearnedRule(
  client: Pick<SupabaseClient, 'from'>,
  userId: string,
  prev: Transaction | undefined,
  data: Partial<Transaction>,
): Promise<{ pattern: string } | null> {
  if (!prev || !data.category || data.category === prev.category) return null;

  const key = ruleKeyFor(prev);
  if (!key) return null;

  const pattern = merchantRulePattern(key, { exact: isTransferLike(prev) });
  if (!pattern) return null;

  const found = await client
    .from('transaction_rules')
    .select('id')
    .eq('user_id', userId)
    .eq('entity_pattern', pattern)
    .limit(1);
  if (found.error) throw found.error;

  const fields = {
    category: data.category,
    type: data.type ?? prev.type,
    priority: 100,
    is_active: true,
    notes: 'Learned from a manual correction',
    updated_at: new Date().toISOString(),
  };

  const row = found.data?.[0];
  if (row) {
    const updated = await client
      .from('transaction_rules')
      .update(fields)
      .eq('id', row.id)
      .eq('user_id', userId);
    if (updated.error) throw updated.error;
  } else {
    const inserted = await client
      .from('transaction_rules')
      .insert({ user_id: userId, entity_pattern: pattern, ...fields });
    if (inserted.error) throw inserted.error;
  }

  return { pattern };
}
