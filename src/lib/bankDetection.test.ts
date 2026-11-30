import { describe, expect, it } from 'vitest';
import {
  detectActiveBanks,
  findMissingUserBanks,
  normalizeBankName,
} from './bankDetection';

describe('bankDetection', () => {
  it('normalizes bank names and drops placeholders', () => {
    expect(normalizeBankName('  CIB   Bank  ')).toBe('CIB Bank');
    expect(normalizeBankName('')).toBeNull();
    expect(normalizeBankName('   ')).toBeNull();
    expect(normalizeBankName('—')).toBeNull();
    expect(normalizeBankName('Unknown')).toBeNull();
    expect(normalizeBankName('N/A')).toBeNull();
  });

  it('auto-detects active banks from saved banks and transactions with case-insensitive dedup', () => {
    expect(detectActiveBanks([], [])).toEqual([]);
    expect(
      detectActiveBanks(
        [{ name: 'CIB' }],
        [
          { bank: 'cib' },
          { bank: 'Banque Misr' },
          { bank: 'InstaPay' },
          { bank: 'Unknown' },
          { bank: null },
        ]
      )
    ).toEqual(['Banque Misr', 'CIB']); // InstaPay moves money; it is not a bank
  });

  it('finds transaction banks missing from user_banks for silent auto-registration', () => {
    expect(
      findMissingUserBanks(
        [{ name: 'CIB' }, { name: 'Cash' }],
        [
          { bank: 'cib' },
          { bank: 'Vodafone Cash' },
          { bank: 'vodafone cash' },
          { bank: 'ADIB' },
          { bank: '—' },
        ]
      )
    ).toEqual(['ADIB', 'Vodafone Cash']);
  });
});
