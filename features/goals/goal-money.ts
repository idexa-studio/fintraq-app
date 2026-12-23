import type { GoalView } from '@/features/goals/goal-view';

/** Money going into a goal counted by hand, or coming back out. */
export type MoneyWay = 'in' | 'out';

/** Why the amount cannot be recorded yet, or null when it can. */
export type MoneyBlocker = 'amount' | 'tooMuch';

const CENTS = 100;

/** No more comes out than is there; compared in cents, as sums carry the small errors of adding decimals. */
export function moneyBlockerOf(way: MoneyWay, amount: number | null, saved: number): MoneyBlocker | null {
  if (!amount || amount <= 0) return 'amount';
  return way === 'out' && Math.round(amount * CENTS) > Math.round(saved * CENTS) ? 'tooMuch' : null;
}

/** The one amount worth offering ready-made. */
export type MoneyOffer = { kind: 'month' | 'left' | 'all'; amount: number };

/** Going in, what this month still needs, or all that is left when no month asks for anything. Coming out, all of it. */
export function moneyOfferOf(way: MoneyWay, goal: Pick<GoalView, 'saved' | 'left' | 'dueNow'>): MoneyOffer | null {
  if (way === 'out') return goal.saved > 0 ? { kind: 'all', amount: goal.saved } : null;
  if (goal.dueNow && goal.dueNow < goal.left) return { kind: 'month', amount: goal.dueNow };
  return goal.left > 0 ? { kind: 'left', amount: goal.left } : null;
}
