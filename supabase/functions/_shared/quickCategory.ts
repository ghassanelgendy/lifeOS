// Category choices for the quick-expense webhook that need no AI call. Pure module (no I/O).

import { isMerchantAlias, lookupMerchant } from './merchants.ts';

export interface QuickRule {
  entity_pattern?: string | null;
  category: string;
  type?: string | null;
  bank?: string | null;
  transaction_type?: string | null;
}

/**
 * First rule (already sorted by priority) that applies to a typed expense description. Income rules
 * and rules that also require a bank or transaction type never apply: a quick expense has neither.
 */
export function findExpenseRule(rules: QuickRule[], description: string, valid: ReadonlySet<string>): QuickRule | null {
  for (const rule of rules) {
    if (!rule.entity_pattern || rule.type === 'income' || rule.bank || rule.transaction_type) continue;
    try {
      if (new RegExp(rule.entity_pattern, 'i').test(description) && valid.has(rule.category)) return rule;
    } catch {
      // malformed pattern, skip
    }
  }
  return null;
}

/**
 * Category when the whole description is a known brand (plus digits). Free text such as
 * "lunch at noon" is not a merchant name, so it returns null.
 */
export function brandOnlyCategory(description: string | null | undefined): string | null {
  if (!description || !isMerchantAlias(description)) return null;
  const match = lookupMerchant(description);
  return match && match.confidence >= 0.9 ? match.category : null;
}
