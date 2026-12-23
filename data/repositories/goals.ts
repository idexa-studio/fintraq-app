import { db } from '@/data/db/client';
import { accounts, goalContributions, goals, payments } from '@/data/db/schema';
import { PAYMENT_LOCAL_MONTH } from '@/data/db/sql';
import type { DbTx } from '@/data/repositories/transactions';
import type { GoalMonth } from '@/shared/calc/goals';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';

/**
 * Goals (release 2.2.0). This file only reads and writes them; how far along one is, its plan and
 * what to set aside each month are worked out by the rules in `shared/calc/goals.ts`.
 */

export type Goal = typeof goals.$inferSelect;
export type NewGoal = Pick<Goal, 'name' | 'icon' | 'color' | 'currency' | 'targetAmount' | 'targetDate' | 'source' | 'accountId' | 'openingAmount'>;

/**
 * A goal with where its money is: the account that feeds it (null when counted by hand, or
 * deleted), what is counted by hand, and what went in this month from either.
 */
export type GoalWithSource = Goal & { account: { name: string; currency: string; balance: number } | null; contributed: number; thisMonth: number };

/** The account already feeds another goal. */
export class GoalAccountTakenError extends Error {
  constructor() {
    super('This account already feeds a goal.');
    this.name = 'GoalAccountTakenError';
  }
}

/** Added up in cents, so many small amounts leave no crumbs. */
const total = (amount: SQL) => sql<number>`COALESCE(ROUND(SUM(${amount}), 2), 0)`;
const CONTRIBUTED = total(sql`${goalContributions.amount}`);

/** Everything recorded on an account, both sides of a transfer included. */
const onAccount = (id: number | typeof goals.accountId) => sql`(${payments.accountId} = ${id} OR (${payments.type} = 'TR' AND ${payments.toAccountId} = ${id}))`;
/** What each of those did to its balance. */
const movedOn = (id: number | typeof goals.accountId) =>
  total(sql`CASE WHEN ${payments.type} = 'CR' OR (${payments.type} = 'TR' AND ${payments.toAccountId} = ${id}) THEN ${payments.amount} ELSE -${payments.amount} END`);

/** Every goal, oldest first. `month` (YYYY-MM) is the one in progress; anything dated ahead is saved already, so it counts in it. */
export const getGoals = async (month: string): Promise<GoalWithSource[]> => {
  const rows = await db
    .select({
      goal: goals, name: accounts.name, currency: accounts.currency, balance: accounts.balance,
      byHand: CONTRIBUTED,
      byHandThisMonth: total(sql`CASE WHEN ${goalContributions.day} >= ${month} THEN ${goalContributions.amount} END`),
      movedThisMonth: sql<number>`(SELECT ${movedOn(goals.accountId)} FROM ${payments} WHERE ${onAccount(goals.accountId)} AND ${PAYMENT_LOCAL_MONTH} >= ${month})`,
    })
    .from(goals)
    .leftJoin(accounts, eq(goals.accountId, accounts.id))
    .leftJoin(goalContributions, eq(goalContributions.goalId, goals.id))
    .groupBy(goals.id)
    .orderBy(goals.createdAt, goals.id);
  return rows.map(({ goal, name, currency, balance, byHand, byHandThisMonth, movedThisMonth }) => ({
    ...goal,
    contributed: goal.openingAmount + byHand,
    thisMonth: goal.source === 'hand' ? byHandThisMonth : movedThisMonth,
    account: name === null ? null : { name, currency: currency ?? goal.currency, balance: balance ?? 0 },
  }));
};

/**
 * What went into a goal month by month, less what came out, oldest first. For one fed by an
 * account that is how its balance moved. What was there at the start is in no month.
 */
export const getGoalMonths = async (goal: Pick<Goal, 'id' | 'source' | 'accountId'>): Promise<GoalMonth[]> => {
  if (goal.source === 'hand') {
    const month = sql<string>`substr(${goalContributions.day}, 1, 7)`;
    return db.select({ month, amount: CONTRIBUTED }).from(goalContributions).where(eq(goalContributions.goalId, goal.id)).groupBy(month).orderBy(month);
  }
  if (goal.accountId === null) return [];
  return db.select({ month: PAYMENT_LOCAL_MONTH, amount: movedOn(goal.accountId) }).from(payments).where(onAccount(goal.accountId)).groupBy(PAYMENT_LOCAL_MONTH).orderBy(PAYMENT_LOCAL_MONTH);
};

/** Refuses an account that already feeds a goal other than `exceptId`. */
const requireFreeAccount = (tx: DbTx, accountId: number | null, exceptId?: number): void => {
  if (accountId === null) return;
  const taken = tx.select({ id: goals.id }).from(goals).where(eq(goals.accountId, accountId)).get();
  if (taken && taken.id !== exceptId) throw new GoalAccountTakenError();
};

/** In one transaction, so two taps cannot give one account two goals. */
export const createGoal = async (data: NewGoal): Promise<Goal> =>
  db.transaction((tx) => {
    requireFreeAccount(tx, data.accountId);
    return tx.insert(goals).values(data).returning().get();
  });

export const updateGoal = async (id: number, data: NewGoal): Promise<Goal | undefined> =>
  db.transaction((tx) => {
    requireFreeAccount(tx, data.accountId, id);
    return tx.update(goals).set({ ...data, updatedAt: new Date().toISOString() }).where(eq(goals.id, id)).returning().get();
  });

/**
 * Puts money towards a goal counted by hand, or takes it out with a negative amount. No more comes
 * out than is there. Returns what was actually moved.
 */
export const contributeToGoal = async (goalId: number, amount: number, day: string): Promise<number> =>
  db.transaction((tx) => {
    const opening = tx.select({ amount: goals.openingAmount }).from(goals).where(eq(goals.id, goalId)).get()?.amount ?? 0;
    const there = Math.max(0, opening + (tx.select({ sum: CONTRIBUTED }).from(goalContributions).where(eq(goalContributions.goalId, goalId)).get()?.sum ?? 0));
    const moved = Math.max(amount, -there);
    if (moved !== 0) tx.insert(goalContributions).values({ goalId, amount: moved, day }).run();
    return moved === 0 ? 0 : moved;
  });

/** Notes the day a goal was first reached. False when it already was, so the moment is shown once. */
export const markGoalReached = async (id: number, day: string): Promise<boolean> =>
  (await db.update(goals).set({ reachedOn: day }).where(and(eq(goals.id, id), isNull(goals.reachedOn))).returning({ id: goals.id })).length > 0;

/** Its contributions go with it. An account that fed it is untouched. */
export const deleteGoal = async (id: number): Promise<void> => {
  await db.delete(goals).where(eq(goals.id, id));
};
