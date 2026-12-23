import type { GoalWithSource } from '@/data/repositories/goals';
import { goalStanding } from '@/shared/calc/goals';
import type { GoalSource, GoalStanding } from '@/shared/calc/goals';

/** A goal as the screens draw it: what it is, where its money is, and how far along it is today. */
export type GoalView = GoalStanding & {
  id: number;
  name: string;
  icon: string;
  color: number;
  currency: string;
  targetAmount: number;
  targetDate: string | null;
  /** The day it was first said to be reached; null until then. */
  reachedOn: string | null;
  source: GoalSource;
  accountId: number | null;
  /** Counted by hand: what was there when it was added, then that and everything put in since. */
  openingAmount: number;
  contributed: number;
  /** What went in this month, less what came out. */
  thisMonth: number;
  /** The account that feeds it; null when counted by hand, or once the account was deleted. */
  accountName: string | null;
};

export const goalView = (goal: GoalWithSource, today: string): GoalView => ({
  id: goal.id,
  name: goal.name,
  icon: goal.icon,
  color: goal.color,
  // What is saved is in the account's currency, so the goal is read in it too.
  currency: goal.account?.currency ?? goal.currency,
  targetAmount: goal.targetAmount,
  targetDate: goal.targetDate,
  reachedOn: goal.reachedOn,
  source: goal.source,
  accountId: goal.accountId,
  openingAmount: goal.openingAmount,
  contributed: goal.contributed,
  thisMonth: goal.thisMonth,
  accountName: goal.account?.name ?? null,
  ...goalStanding(goal, today),
});

/** What needs a look first (stopped, then late), then the goals under way, soonest date first, then those reached. */
const ORDER = { stopped: 0, late: 1, saving: 2, reached: 3 } as const;
/** Sorts after every date. */
const NO_DATE = '9999';

export const byDate = (goals: readonly GoalView[]): GoalView[] =>
  [...goals].sort((a, b) => ORDER[a.state] - ORDER[b.state] || (a.targetDate ?? NO_DATE).localeCompare(b.targetDate ?? NO_DATE) || a.id - b.id);
