/** Test fixture: the synthetic study set (invented banks), read as text. */
import raw from '../../../scripts/sms-bench/synthetic-set.jsonl?raw';

export const MONEY_KINDS = new Set(['transaction', 'reversal', 'refund']);

export const syntheticSet = raw
  .split('\n')
  .filter((line) => line.trim())
  .map(
    (line) =>
      JSON.parse(line) as {
        id: string;
        sender: string;
        body: string;
        expected: { kind: string; direction: string | null; amount: number | null; currency: string | null; party: string | null };
      },
  );
