# Task: write scripts/sms-bench/label.ts

Create ONE new file `/mnt/data/work/lifeOS-smsrev/scripts/sms-bench/label.ts`. Change no other file.
Do not run terminal commands.

It is a Node 24 script (run as `node scripts/sms-bench/label.ts <file.jsonl>`), TypeScript that Node can
run by stripping types: no enums, no parameter properties, import local files with the `.ts` extension.
Use only `node:fs`, `node:readline/promises`, `node:process`.

Input: a JSON-lines file. Each line:

```ts
interface Line {
  id: string;
  sender: string;
  body: string;
  tags: string[];
  party_alt: string[];
  owner?: { kind: string; direction?: string } | null;
  expected: {
    kind: string | null; direction: string | null; amount: number | null; currency: string | null;
    party: string | null; account_last4: string | null; balance: number | null;
  };
}
```

Behaviour:
1. If no path argument is given, print `usage: node scripts/sms-bench/label.ts <file.jsonl>` and set `process.exitCode = 1`.
2. Read the file, ignore blank lines, parse each line.
3. For each line whose `expected.kind` is null, print the position (`3/40`), the sender, the body, and
   `owner` if present. Then ask these questions one at a time:
   - kind: one of `transaction reversal refund declined otp promo reminder balance other`.
     The default (empty answer) is `owner.kind` if present. `s` skips this message, `q` quits.
     Any other value: ask again.
   - only if kind is `transaction`, `reversal` or `refund`:
     direction (`in` or `out`, default `owner.direction` lowercased, ask again on anything else),
     amount (positive number, commas allowed, required, ask again until valid),
     currency (3 letters, upper-cased, default `EGP`),
     party (free text, empty means null),
     account last 4 digits (exactly 4 digits or empty for null),
     balance (number or empty for null).
   - for every other kind those six fields stay null.
4. After each labelled message, rewrite the whole file (all lines, one JSON object per line, trailing
   newline), so quitting loses nothing.
5. At the end print how many lines are labelled out of the total.

Keep it short (under 90 lines). Start the file with a block comment saying: labels an export made by the
app's "Export test samples"; keep the file outside the repository (it comes from real messages).
