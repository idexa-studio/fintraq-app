/** Transactions, loans and search run for real, on the app's own schema (see `memory-database`). */
import { migrate, sqlite } from '@/data/db/testing/memory-database';
import { LedgerError } from '@/data/repositories/ledger';
import { addRepayment, createLoan, getLoanWithStats } from '@/data/repositories/loans';
import { globalSearch } from '@/data/repositories/search';
import { PAGE_SIZE, getTransactionsPaged, updateTransaction } from '@/data/repositories/transactions';
import type { Payment } from '@/data/repositories/transactions';

jest.mock('expo-sqlite', () => ({}));
jest.mock('@/data/db/client', () => jest.requireActual('@/data/db/testing/memory-database'));
jest.mock('@/shared/logging/logger', () => ({ LoggerService: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));

const RUPEES = 1;
const RUPEES_TOO = 2;
const DOLLARS = 3;
const SAME_MOMENT = '2026-12-01T12:00:00.000Z';

const balanceOf = (id: number) => (sqlite.prepare('SELECT balance FROM accounts WHERE id = ?').get(id) as { balance: number }).balance;
const paymentsOf = (loanId: number) => sqlite.prepare('SELECT id, account_id AS accountId, category_id AS categoryId, amount, type, datetime, note FROM payments WHERE loan_id = ? ORDER BY id').all(loanId) as unknown as Payment[];

beforeAll(migrate);
beforeEach(() => {
  sqlite.exec(`
    DELETE FROM payments; DELETE FROM loans; DELETE FROM accounts; DELETE FROM categories;
    INSERT INTO accounts (id, name, holderName, accountNumber, color, currency, balance) VALUES
      (1, 'Everyday', 'A', '', 1, 'INR', 1000), (2, 'Bank', 'A', '', 2, 'INR', 1000), (3, 'Dollars', 'A', '', 3, 'USD', 1000);
    INSERT INTO categories (id, name, type, color) VALUES (1, 'Others', 'CR,DR,TR', 3);
  `);
});

describe('the pages of a list', () => {
  it.each(['date', 'amount'] as const)('show each transaction once when many are equal, by %s', async (sortBy) => {
    // Stored in an order of their own, so equal ones do not fall into place by luck.
    const insert = sqlite.prepare(`INSERT INTO payments (id, account_id, category_id, amount, type, datetime, note) VALUES (?, 1, 1, 10, 'DR', '${SAME_MOMENT}', '')`);
    for (let i = 0; i < PAGE_SIZE * 2; i += 1) insert.run(((i * 7) % (PAGE_SIZE * 2)) + 1);
    const ids = (await Promise.all([0, 1].map((page) => getTransactionsPaged(page, { sortBy })))).flat().map((row) => row.id);
    expect(ids).toEqual(Array.from({ length: PAGE_SIZE * 2 }, (_, i) => PAGE_SIZE * 2 - i));
  });
});

describe('searching', () => {
  beforeEach(() => {
    sqlite.exec(`INSERT INTO payments (account_id, category_id, amount, type, datetime, note) VALUES
      (1, 1, 10, 'DR', '${SAME_MOMENT}', '50% off shoes'), (1, 1, 20, 'DR', '${SAME_MOMENT}', '500 bricks'), (1, 1, 30, 'DR', '${SAME_MOMENT}', 'a_b')`);
  });

  it('finds what was typed, not what its signs mean to the database', async () => {
    const notes = async (query: string) => (await globalSearch(query)).transactions.map((row) => row.note);
    expect(await notes('50%')).toEqual(['50% off shoes']);
    expect(await notes('a_b')).toEqual(['a_b']);
    expect(await notes('__')).toEqual([]);
    expect(await notes('SHOES')).toEqual(['50% off shoes']);
  });

  it('matches a list’s own search, by note, category and account', async () => {
    const notes = async (search: string) => (await getTransactionsPaged(0, { search, sortBy: 'amount', sortOrder: 'asc' })).map((row) => row.note);
    expect(await notes('50%')).toEqual(['50% off shoes']);
    expect(await notes('other')).toHaveLength(3);
    expect(await notes('everyday')).toHaveLength(3);
  });
});

describe('a payment of a loan', () => {
  const lend = () => createLoan({ type: 'lend', principal: 100, currency: 'INR', accountId: RUPEES, categoryId: 1 }, { note: '', datetime: SAME_MOMENT });
  const moved = ({ categoryId, amount, type, datetime, note }: Payment, accountId: number) => ({ categoryId, amount, type, datetime, note, accountId });

  it('cannot be moved to an account in another currency, and nothing changes when it is tried', async () => {
    const loan = await lend();
    const [principal] = paymentsOf(loan.id);
    await expect(updateTransaction(principal!.id, moved(principal!, DOLLARS))).rejects.toThrow(LedgerError);
    expect([balanceOf(RUPEES), balanceOf(DOLLARS)]).toEqual([900, 1000]);
    await expect(addRepayment({ loanId: loan.id, loanType: 'lend', personId: null, accountId: DOLLARS, categoryId: 1, amount: 10, datetime: SAME_MOMENT, note: '' })).rejects.toThrow(LedgerError);
  });

  it('takes the loan with it when the money lent moves to another account', async () => {
    const loan = await lend();
    const [principal] = paymentsOf(loan.id);
    await updateTransaction(principal!.id, moved(principal!, RUPEES_TOO));
    expect([balanceOf(RUPEES), balanceOf(RUPEES_TOO)]).toEqual([1000, 900]);
    expect(await getLoanWithStats(loan.id)).toMatchObject({ accountName: 'Bank', principal: 100 });
  });

  it('leaves the loan’s account alone when a repayment moves', async () => {
    const loan = await lend();
    await addRepayment({ loanId: loan.id, loanType: 'lend', personId: null, accountId: RUPEES, categoryId: 1, amount: 40, datetime: SAME_MOMENT, note: '' });
    const repayment = paymentsOf(loan.id)[1]!;
    await updateTransaction(repayment.id, moved(repayment, RUPEES_TOO));
    expect(await getLoanWithStats(loan.id)).toMatchObject({ accountName: 'Everyday', outstanding: 60 });
  });
});
