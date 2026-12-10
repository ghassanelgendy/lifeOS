import { describe, expect, it } from 'vitest';
import { adjustDailyTotals, analyzeLedger, cashFlowFilter, namesMatch } from './ledger';
import { parseBankSms } from '../androidSms/bankSms';
import { TransactionParser } from '../../../supabase/functions/_shared/smsParsing.ts';
import type { Transaction } from '../../types/schema';
import { DEFAULT_FEE_RULES } from './fees';

// Names and numbers are made up; the shapes follow real alerts (masked names, account vs card).
let seq = 0;
function tx(over: Partial<Transaction> & { time: string }): Transaction {
  const direction = over.direction ?? 'Out';
  return {
    id: `t${++seq}`,
    type: direction === 'In' ? 'income' : 'expense',
    category: direction === 'In' ? 'other_income' : 'ipn',
    amount: 100,
    date: '2026-11-20',
    is_recurring: false,
    bank: 'NBE',
    direction,
    transaction_type: direction === 'In' ? 'IPN In' : 'IPN Out',
    source: 'sms',
    created_at: '',
    updated_at: '',
    ...over,
  };
}

const byId = (rows: Transaction[]) => new Map(analyzeLedger(rows).transactions.map((t) => [t.id, t]));

describe('banks', () => {
  it('names the bank from the sender when a row says InstaPay or Unknown', () => {
    const rows = [
      tx({ time: '10:00', bank: 'InstaPay', sender: 'BDC' }),
      tx({ time: '11:00', bank: 'Unknown', sender: 'ABK-Egypt' }),
    ];
    expect(analyzeLedger(rows).transactions.map((t) => t.bank)).toEqual(['Banque du Caire', 'ABK']);
  });

  it('places an InstaPay alert by its account number', () => {
    const rows = [
      tx({ time: '10:00', account: '****2211', bank: 'CIB' }),
      tx({ time: '11:00', account: '****2211', bank: 'InstaPay', sender: 'InstaPay' }),
      tx({ time: '12:00', account: '****9999', bank: 'InstaPay', sender: 'InstaPay' }),
    ];
    expect(analyzeLedger(rows).transactions.map((t) => t.bank)).toEqual(['CIB', 'CIB', undefined]);
  });
});

describe('unplaced card rows', () => {
  it('puts a card SMS saved without a bank or sender at the bank that owns the number', () => {
    const rows = [
      tx({ time: '09:00', account: '****1473', bank: 'QNB', transaction_type: 'Card Purchase', category: 'food' }),
      tx({ time: '10:00', account: '****1473', bank: undefined, sender: undefined, transaction_type: 'Card Purchase', category: 'food' }),
    ];
    expect(analyzeLedger(rows).transactions.map((t) => t.bank)).toEqual(['QNB', 'QNB']);
  });

  it('writes every spelling of a QNB number the same way', () => {
    const rows = ['0050', '***50', '****0050', '0050/**7893', '**7893'].map((account, i) =>
      tx({ time: `0${i}:00`, account, bank: 'QNB' }),
    );
    expect(analyzeLedger(rows).transactions.map((t) => t.account)).toEqual([
      '****0050', '****0050', '****0050', '****0050/****7893', '****7893',
    ]);
  });
});

describe('accounts', () => {
  const card = (account: string) => tx({ time: '09:00', account, transaction_type: 'Card Purchase', category: 'food' });

  it('treats the only account number and the only card number at a bank as one account', () => {
    const { accounts } = analyzeLedger([tx({ time: '10:00', account: '****0190' }), card('****4389')]);
    expect(accounts).toMatchObject([{ bank: 'NBE', id: '0190', linked: ['4389'] }]);
  });

  it('does not guess between two cards, and follows the user once they choose', () => {
    const rows = [tx({ time: '10:00', account: '****0190' }), card('****4389'), card('****1308')];
    expect(analyzeLedger(rows).accounts).toHaveLength(3);
    const linked = analyzeLedger(rows, { links: { 'NBE|4389': '0190' } });
    expect(linked.accounts.map((a) => [a.id, a.linked])).toEqual([['0190', ['4389']], ['1308', []]]);
    expect(linked.transactions[1].account_key).toBe('NBE|0190');
  });

  it('lets the user separate numbers that were joined automatically', () => {
    const rows = [tx({ time: '10:00', account: '****0190' }), card('****4389')];
    expect(analyzeLedger(rows, { links: { 'NBE|4389': '4389' } }).accounts).toHaveLength(2);
  });

  it('reads two numbers in one field, short forms, and ignores phone numbers', () => {
    const { accounts } = analyzeLedger([
      tx({ time: '10:00', account: '0050/**7893', bank: 'QNB' }),
      tx({ time: '11:00', account: '***50', bank: 'QNB' }),
      tx({ time: '12:00', account: '01016188010', bank: 'Orange Cash' }),
    ]);
    expect(accounts).toMatchObject([{ bank: 'QNB', id: '0050', linked: ['7893'] }]);
    expect(accounts).toHaveLength(1);
  });
});

describe('transfers between the user\'s own accounts', () => {
  const mine = 'منى م*** ع** ا*****';

  it('pairs the same amount leaving one bank and arriving at another', () => {
    const out = tx({ time: '15:01:26', entity: mine, account: '****0190' });
    const into = tx({ time: '15:01:34', direction: 'In', bank: 'Orange Cash', transaction_type: 'Transfer In' });
    const rows = byId([out, into]);
    expect(rows.get(out.id)).toMatchObject({ is_self_transfer: true, transfer_partner_id: into.id });
    expect(rows.get(into.id)?.is_self_transfer).toBe(true);
  });

  it('uses names learned from those pairs for the same bank and for one-sided messages', () => {
    const rows = [
      tx({ time: '10:00:00', entity: mine, amount: 100 }),
      tx({ time: '10:00:05', direction: 'In', bank: 'Orange Cash', amount: 100 }),
      tx({ time: '11:00:00', entity: 'Ahli A**', amount: 300 }),
      tx({ time: '11:00:03', direction: 'In', bank: 'ABK', entity: 'منى محمد على', amount: 300 }),
      // Between two accounts at one bank; the sending alert has no account number.
      tx({ time: '21:54:50', direction: 'In', account: '****0190', entity: 'MONA MOHAMED ALI', amount: 5000 }),
      tx({ time: '21:55:02', entity: mine, amount: 5000 }),
      // The receiving account sends no SMS.
      tx({ time: '22:30:00', entity: mine, amount: 6000 }),
      // A relative with the same family names is somebody else.
      tx({ time: '23:00:00', entity: 'سمير م*** ع** ا*****', amount: 180 }),
    ];
    expect(analyzeLedger(rows).transactions.map((t) => !!t.is_self_transfer)).toEqual([
      true, true, true, true, true, true, true, false,
    ]);
  });

  it('keeps real payments: same account, different amounts, far apart, or card purchases', () => {
    const rows = [
      tx({ time: '10:00', account: '****0190', amount: 50 }),
      tx({ time: '10:01', direction: 'In', account: '****0190', amount: 50 }),
      tx({ time: '11:00', amount: 120 }),
      tx({ time: '11:01', direction: 'In', bank: 'Orange Cash', amount: 100 }),
      tx({ time: '12:00', amount: 70 }),
      tx({ time: '12:20', direction: 'In', bank: 'CIB', amount: 70 }),
      tx({ time: '13:00', amount: 90, transaction_type: 'Card Purchase', category: 'food' }),
      tx({ time: '13:01', direction: 'In', bank: 'CIB', amount: 90 }),
    ];
    expect(analyzeLedger(rows).transactions.some((t) => t.is_self_transfer)).toBe(false);
  });

  it('matches a card bill paid to the receiving bank', () => {
    const out = tx({ time: '15:47', entity: 'Banque d* C****', amount: 2088 });
    const into = tx({ time: '15:58', direction: 'In', bank: 'InstaPay', sender: 'BDC', amount: 2088 });
    expect(byId([out, into]).get(into.id)?.is_self_transfer).toBe(true);
  });

  it('obeys the user either way', () => {
    const out = tx({ time: '10:00' });
    const into = tx({ time: '10:00', direction: 'In', bank: 'CIB' });
    const alone = tx({ time: '18:00', amount: 40 });
    const result = analyzeLedger([out, into, alone], { overrides: { [out.id]: 'normal', [alone.id]: 'transfer' } });
    expect(result.transactions.map((t) => t.is_self_transfer)).toEqual([false, false, true]);
  });

  it('drops pairs from totals, but keeps money that left the bank being looked at', () => {
    const { transactions } = analyzeLedger([
      tx({ time: '10:00', amount: 500 }),
      tx({ time: '10:00', direction: 'In', bank: 'CIB', amount: 500 }),
    ]);
    expect(transactions.filter(cashFlowFilter(transactions))).toHaveLength(0);
    const nbe = transactions.filter((t) => t.bank === 'NBE');
    expect(nbe.filter(cashFlowFilter(nbe, true))).toHaveLength(1);
    expect(
      adjustDailyTotals([{ date: '2026-11-20', income: 500, expense: 500, balance: 0 }], transactions),
    ).toEqual([{ date: '2026-11-20', income: 0, expense: 0, balance: 0 }]);
  });

  it('matches masked names only when the first name and the rest agree', () => {
    expect(namesMatch('Mona M****** A**', 'MONA MOHAMED ALI', 3)).toBe(true);
    expect(namesMatch('Mona M****** S**', 'MONA MOHAMED ALI', 3)).toBe(false);
    expect(namesMatch('M*** Mohamed', 'Mona Mohamed')).toBe(false);
  });
});

describe('card bill reminders', () => {
  const body = 'Your credit card statement amount EGP 2,071.52 must be paid before 30-11-2026';

  it('are not imported by either parser', () => {
    expect(parseBankSms('BDC', body)).toEqual({ kind: 'ignored', reason: 'not_transaction' });
    expect(new TransactionParser().parse(body, 'BDC').skipInsert).toBe(true);
  });

  it('already saved are left out of totals', () => {
    const { transactions } = analyzeLedger([tx({ time: '08:00', entity: 'be paid before 30-11-2026' })]);
    expect(transactions[0].is_notice).toBe(true);
    expect(transactions.filter(cashFlowFilter(transactions, true))).toHaveLength(0);
  });

  it('do not swallow a real payment confirmation', () => {
    const paid = 'EGP 500.00 has been debited from your account for your card, the rest must be paid before 30/11';
    expect(parseBankSms('CIB', paid).kind).toBe('transaction');
  });
});

describe('sender IDs', () => {
  it.each([['BanK-AlAhly', 'NBE'], ['BDC', 'Banque du Caire'], ['ABK-Egypt', 'ABK'], ['SAIB Bank', 'SAIB'], ['ADIB-Egypt', 'ADIB']])(
    '%s is %s',
    (sender, bank) => {
      expect(new TransactionParser().parse('InstaPay transfer received with amount EGP 10.00', sender).bank).toBe(bank);
    },
  );
});

describe('transaction fees', () => {
  const row = (over: Partial<Transaction>) =>
    ({ ...tx({ time: '10:00' }), id: 'f1', type: 'expense', direction: 'Out', amount: 1000, transaction_type: 'IPN Transfer', ...over }) as Transaction;

  it('puts a fee on outgoing rows from the rules and adds it to the day total', () => {
    const { transactions } = analyzeLedger([row({})], { feeRules: DEFAULT_FEE_RULES });
    expect(transactions[0].fee).toBe(1);
    const [day] = adjustDailyTotals([{ date: transactions[0].date, income: 0, expense: 1000, balance: -1000 }], transactions);
    expect(day.expense).toBe(1001);
    expect(day.balance).toBe(-1001);
  });

  it('is zero with no rules, so older behaviour is unchanged', () => {
    expect(analyzeLedger([row({})]).transactions[0].fee).toBe(0);
  });
});
