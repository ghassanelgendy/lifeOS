import { describe, expect, it } from 'vitest';
import { isSmsImportedTransaction } from './badge';

describe('isSmsImportedTransaction', () => {
  it('detects source === sms', () => {
    expect(isSmsImportedTransaction({ source: 'sms' })).toBe(true);
  });

  it('detects sms_dedup processing notes', () => {
    expect(isSmsImportedTransaction({ processing_notes: 'sms_dedup=abc123' })).toBe(true);
    expect(isSmsImportedTransaction({ processing_notes: 'Parsed from Bank SMS' })).toBe(true);
  });

  it('returns false for manual transactions', () => {
    expect(isSmsImportedTransaction({})).toBe(false);
    expect(isSmsImportedTransaction({ source: 'manual', processing_notes: 'Added by hand' })).toBe(false);
  });
});
