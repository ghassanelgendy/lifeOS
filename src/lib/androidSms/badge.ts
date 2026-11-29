import type { Transaction } from '../../types/schema';

/**
 * True when a transaction was imported from a bank SMS (on-device Android parser or `process-sms`).
 */
export function isSmsImportedTransaction(tx: Pick<Transaction, 'source' | 'processing_notes'>): boolean {
  if (tx.source === 'sms') return true;
  const notes = tx.processing_notes?.toLowerCase() ?? '';
  return notes.includes('sms_dedup=') || notes.includes('bank sms');
}
