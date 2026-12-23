/**
 * The goals repository run for real: the app's own migrations and queries on SQLite (Node's own),
 * through a stand-in for the phone's driver.
 */
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import {
  GoalAccountTakenError, contributeToGoal, createGoal, deleteGoal, getGoalMonths, getGoals, markGoalReached, updateGoal,
} from '@/data/repositories/goals';
import type { NewGoal } from '@/data/repositories/goals';

const mockSqlite = (() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
  return new DatabaseSync(':memory:');
})();

// Only its live-query hook needs the phone's module.
jest.mock('expo-sqlite', () => ({}));
jest.mock('@/data/db/client', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { drizzle } = require('drizzle-orm/expo-sqlite');
  const prepareSync = (text: string) => ({
    executeSync: (values: (string | number | null)[]) => {
      const statement = mockSqlite.prepare(text);
      if (statement.columns().length > 0) return { getAllSync: () => statement.all(...values), getFirstSync: () => statement.get(...values) ?? null };
      const { changes, lastInsertRowid } = statement.run(...values);
      return { changes, lastInsertRowId: Number(lastInsertRowid) };
    },
    executeForRawResultSync: (values: (string | number | null)[]) => {
      const statement = mockSqlite.prepare(text);
      statement.setReturnArrays(true);
      return { getAllSync: () => statement.all(...values) };
    },
  });
  return { db: drizzle({ prepareSync }) };
});

const DRIZZLE = join(__dirname, '..', '..', '..', 'drizzle');
const goal = (over: Partial<NewGoal> = {}): NewGoal => ({
  name: 'Holiday', icon: 'airplane', color: 1, currency: 'USD', targetAmount: 3000, targetDate: null, source: 'hand', accountId: null, openingAmount: 0, ...over,
});

beforeAll(() => {
  mockSqlite.exec('PRAGMA foreign_keys = ON;');
  readdirSync(DRIZZLE).filter((name) => /^\d{4}_.*\.sql$/.test(name)).sort()
    .forEach((name) => readFileSync(join(DRIZZLE, name), 'utf8').split('--> statement-breakpoint').forEach((statement) => { if (statement.trim()) mockSqlite.exec(statement); }));
  mockSqlite.exec(`
    INSERT INTO accounts (id, name, holderName, accountNumber, color, currency, balance) VALUES (1, 'Everyday', 'A', '', 1, 'INR', 500), (2, 'Savings', 'A', '', 2, 'INR', 1130.3);
    INSERT INTO categories (id, name, type, color) VALUES (1, 'Other', 'DR', 3);
    INSERT INTO payments (account_id, category_id, to_account_id, amount, type, datetime, note) VALUES
      (1, 1, 2, 300, 'TR', '2026-11-15T12:00:00.000Z', ''),
      (2, 1, 1, 50, 'TR', '2026-11-16T12:00:00.000Z', ''),
      (2, 1, NULL, 100.1, 'CR', '2026-12-10T12:00:00.000Z', ''),
      (2, 1, NULL, 0.2, 'CR', '2026-12-11T12:00:00.000Z', ''),
      (2, 1, NULL, 20, 'DR', '2026-12-12T12:00:00.000Z', ''),
      (1, 1, NULL, 75, 'DR', '2026-12-12T12:00:00.000Z', '');
  `);
});

afterEach(() => mockSqlite.exec('DELETE FROM goals;'));

describe('a goal fed by an account', () => {
  it('reads the account’s balance and what moved it each month, both sides of a transfer included', async () => {
    const made = await createGoal(goal({ source: 'account', accountId: 2, currency: 'INR' }));
    expect(await getGoals('2026-12')).toEqual([expect.objectContaining({ id: made.id, thisMonth: 80.3, contributed: 0, account: { name: 'Savings', currency: 'INR', balance: 1130.3 } })]);
    expect(await getGoalMonths(made)).toEqual([{ month: '2026-11', amount: 250 }, { month: '2026-12', amount: 80.3 }]);
  });

  it('has the account to itself, whether adding a goal or changing one', async () => {
    const first = await createGoal(goal({ source: 'account', accountId: 2 }));
    const other = await createGoal(goal());
    await expect(createGoal(goal({ source: 'account', accountId: 2 }))).rejects.toThrow(GoalAccountTakenError);
    await expect(updateGoal(other.id, goal({ source: 'account', accountId: 2 }))).rejects.toThrow(GoalAccountTakenError);
    expect(await updateGoal(first.id, goal({ name: 'Trip', source: 'account', accountId: 2 }))).toMatchObject({ name: 'Trip' });
    expect(await getGoals('2026-12')).toHaveLength(2);
  });
});

describe('a goal counted by hand', () => {
  it('adds up what was there and what was put in, and counts only the second in its months', async () => {
    const made = await createGoal(goal({ openingAmount: 100 }));
    await contributeToGoal(made.id, 50, '2026-11-30');
    await contributeToGoal(made.id, 30, '2026-12-01');
    await contributeToGoal(made.id, -10, '2026-12-05');
    expect(await getGoals('2026-12')).toEqual([expect.objectContaining({ contributed: 170, thisMonth: 20, account: null })]);
    expect(await getGoalMonths(made)).toEqual([{ month: '2026-11', amount: 50 }, { month: '2026-12', amount: 20 }]);
  });

  it('gives back no more than is there', async () => {
    const made = await createGoal(goal({ openingAmount: 40 }));
    expect(await contributeToGoal(made.id, -100, '2026-12-05')).toBe(-40);
    expect(await contributeToGoal(made.id, -5, '2026-12-05')).toBe(0);
    expect((await getGoals('2026-12'))[0]).toMatchObject({ contributed: 0 });
  });

  it('has nothing to give back when less than nothing is there', async () => {
    const made = await createGoal(goal({ openingAmount: 40 }));
    await contributeToGoal(made.id, -40, '2026-12-05');
    await updateGoal(made.id, goal({ openingAmount: 10 }));
    expect(await contributeToGoal(made.id, -5, '2026-12-06')).toBe(0);
  });

  it('takes its entries with it when deleted', async () => {
    const made = await createGoal(goal());
    await contributeToGoal(made.id, 5, '2026-12-05');
    await deleteGoal(made.id);
    expect(mockSqlite.prepare('SELECT COUNT(*) AS n FROM goal_contributions').get()).toEqual({ n: 0 });
  });
});

it('says a goal is reached only the first time', async () => {
  const made = await createGoal(goal());
  expect(await markGoalReached(made.id, '2026-12-05')).toBe(true);
  expect(await markGoalReached(made.id, '2026-12-06')).toBe(false);
  expect((await getGoals('2026-12'))[0]).toMatchObject({ reachedOn: '2026-12-05' });
});
