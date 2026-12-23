/**
 * The rules of goals (docs/PRODUCT.md, "How a goal works"), pure and tested. Days are calendar
 * days written `YYYY-MM-DD`, compared as text and never turned into a moment in time, so a change
 * of time zone cannot move a goal's date.
 */

export type GoalSource = 'account' | 'hand';

/** The fields of a goal the rules read. */
export type GoalTerms = {
  targetAmount: number;
  targetDate: string | null;
  source: GoalSource;
  /** What is counted by hand, from what was there at the start on; read only when that is the source. */
  contributed: number;
  /** The account that feeds it, or null when it has none (counted by hand, or the account was deleted). */
  account: { balance: number } | null;
  /** What went in this calendar month, less what came out. */
  thisMonth: number;
};

/**
 * reached: the target is met. stopped: its account was deleted. late: the date has passed and it
 * is not met. saving: under way, with a date or without one.
 */
export type GoalState = 'reached' | 'stopped' | 'late' | 'saving';

export type GoalStanding = {
  state: GoalState;
  saved: number;
  /** Saved as a share of the target, 0 to 1. */
  share: number;
  /** What is still to be saved, never below zero. */
  left: number;
  /** The calendar months to the date, this one and the date's own included; null with no date ahead. */
  monthsLeft: number | null;
  /** What is still to be set aside this month, after what has gone in already; null with no date ahead. */
  dueNow: number | null;
  /** What to set aside in each month after this one; null when there is none. */
  perMonth: number | null;
};

const MINOR = 100;

/**
 * The calendar months from today to a day ahead, both ends included: from 23 December, any day in
 * June is 7 months. Counted by the calendar, as money is, so it does not change halfway through a
 * month. Null once the day has passed.
 */
export function monthsUntil(today: string, day: string): number | null {
  if (day < today) return null;
  const [y, m] = today.split('-').map(Number) as [number, number];
  const [ty, tm] = day.split('-').map(Number) as [number, number];
  return (ty - y) * 12 + (tm - m) + 1;
}

/** An even share of what is left, rounded up to the cent so that the shares are never short of it. */
export function setAsideEach(left: number, months: number): number {
  // Cents first: 0.1 + 0.2 must not round up to an extra one.
  const cents = Math.round(left * MINOR);
  return Math.ceil(cents / months) / MINOR;
}

/** Where a goal stands today. An account below zero has nothing saved in it. */
export function goalStanding(goal: GoalTerms, today: string): GoalStanding {
  const stopped = goal.source === 'account' && goal.account === null;
  const saved = Math.max(0, goal.source === 'hand' ? goal.contributed : (goal.account?.balance ?? 0));
  // Compared in cents, as balances carry the small errors of adding decimals.
  const left = Math.max(0, Math.round((goal.targetAmount - saved) * MINOR) / MINOR);
  const share = goal.targetAmount > 0 ? Math.min(1, saved / goal.targetAmount) : 0;
  const nothingToSay = { saved, share, left, monthsLeft: null, dueNow: null, perMonth: null };

  if (stopped) return { state: 'stopped', ...nothingToSay };
  if (goal.targetAmount > 0 && left === 0) return { state: 'reached', ...nothingToSay, share: 1 };
  if (goal.targetDate === null) return { state: 'saving', ...nothingToSay };
  const monthsLeft = monthsUntil(today, goal.targetDate);
  if (monthsLeft === null) return { state: 'late', ...nothingToSay };

  // The share is worked out as the month began, so putting this month's in leaves the others as they were.
  const putIn = Math.max(0, goal.thisMonth);
  const each = setAsideEach(left + putIn, monthsLeft);
  const dueNow = Math.min(left, Math.max(0, Math.round((each - putIn) * MINOR) / MINOR));
  const perMonth = monthsLeft === 1 ? null : setAsideEach(left - dueNow, monthsLeft - 1);
  return { state: 'saving', saved, share, left, monthsLeft, dueNow, perMonth };
}

/** The share as a whole percent, rounded down, so 100% is only ever said of a goal that is met. */
export const goalPercent = (share: number): number => Math.min(100, Math.floor(share * 100 + 1e-9));

/** What went into a goal in one month (YYYY-MM), less what came out. */
export type GoalMonth = { month: string; amount: number };

/** One step of a goal's plan, from what was there first to the target. */
export type PlanStep =
  /** What was there before the months that are listed. */
  | { kind: 'before'; amount: number }
  | { kind: 'month'; month: string; amount: number }
  /** The month in progress: what has gone in so far, and what is still to (null with no date ahead). */
  | { kind: 'now'; month: string; amount: number; due: number | null }
  | { kind: 'next'; month: string; amount: number }
  /** The months after the next one, the same amount in each. */
  | { kind: 'then'; months: number; amount: number }
  /** What is still to go, with no month to put it in: no date was set, or it has passed. */
  | { kind: 'left'; amount: number }
  | { kind: 'target'; amount: number; day: string | null; reached: boolean };

/** Past months listed one by one; anything older is summed into the first step. */
const MONTHS_LISTED = 3;

/** The month after a YYYY-MM. */
export const monthAfter = (month: string): string => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

/**
 * A goal as one line of steps: what was there, what each recent month put in, this month so far,
 * then what each month ahead needs. The steps behind always add up to what is saved. A stopped
 * goal has no plan: without its account there is nothing to read.
 */
export function goalPlan(goal: Pick<GoalTerms, 'targetAmount' | 'targetDate' | 'thisMonth'>, standing: GoalStanding, history: readonly GoalMonth[], today: string): PlanStep[] {
  if (standing.state === 'stopped') return [];
  const thisMonth = today.slice(0, 7);
  const sum = (months: readonly GoalMonth[]) => months.reduce((total, one) => total + one.amount, 0);
  const past = history.filter((one) => one.month < thisMonth && one.amount !== 0).sort((a, b) => a.month.localeCompare(b.month)).slice(-MONTHS_LISTED);
  const before = Math.round((standing.saved - sum(past) - goal.thisMonth) * MINOR) / MINOR;

  const steps: PlanStep[] = [
    ...(before !== 0 ? [{ kind: 'before' as const, amount: before }] : []),
    ...past.map((one) => ({ kind: 'month' as const, ...one })),
  ];
  if (standing.state === 'reached') {
    if (goal.thisMonth !== 0) steps.push({ kind: 'month', month: thisMonth, amount: goal.thisMonth });
    return [...steps, { kind: 'target', amount: goal.targetAmount, day: null, reached: true }];
  }

  steps.push({ kind: 'now', month: thisMonth, amount: goal.thisMonth, due: standing.dueNow });
  if (standing.monthsLeft === null) return [...steps, { kind: 'left', amount: standing.left }];

  if (standing.perMonth !== null) {
    steps.push({ kind: 'next', month: monthAfter(thisMonth), amount: standing.perMonth });
    if (standing.monthsLeft > 2) steps.push({ kind: 'then', months: standing.monthsLeft - 2, amount: standing.perMonth });
  }
  return [...steps, { kind: 'target', amount: goal.targetAmount, day: goal.targetDate, reached: false }];
}
