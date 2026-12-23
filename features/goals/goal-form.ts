import type { Account } from '@/data/repositories/accounts';
import type { NewGoal } from '@/data/repositories/goals';
import type { GoalView } from '@/features/goals/goal-view';
import { goalStanding } from '@/shared/calc/goals';
import type { GoalSource, GoalStanding } from '@/shared/calc/goals';
import { parseAmountInput } from '@/shared/format/amount';
import { colorNumberToHex, toDbColor } from '@/shared/format/color';

export const NAME_MIN = 2;
export const NAME_MAX = 50;

/** The mark a new goal starts with. */
export const DEFAULT_GOAL_ICON = 'flag';

/** A goal as it is being filled in. Nothing is saved until the form is confirmed. */
export type GoalDraft = {
  name: string;
  icon: string;
  /** Hex, from the saved palette. */
  color: string;
  /** The target as typed. */
  targetText: string;
  /** YYYY-MM-DD, or null for no date. */
  targetDate: string | null;
  source: GoalSource;
  /** Null until one is chosen. */
  accountId: number | null;
  /** Counted by hand: the currency it is in. */
  currency: string;
  /** Counted by hand: what is there at the start, as typed. */
  openingText: string;
};

export const newGoalDraft = (currency: string, color: string): GoalDraft => ({
  name: '', icon: DEFAULT_GOAL_ICON, color, targetText: '', targetDate: null, source: 'account', accountId: null, currency, openingText: '',
});

export const draftOfGoal = (goal: GoalView): GoalDraft => ({
  name: goal.name,
  icon: goal.icon,
  color: colorNumberToHex(goal.color).toUpperCase(),
  targetText: String(goal.targetAmount),
  targetDate: goal.targetDate,
  source: goal.source,
  accountId: goal.accountId,
  currency: goal.currency,
  openingText: goal.openingAmount > 0 ? String(goal.openingAmount) : '',
});

export const isGoalChanged = (draft: GoalDraft, initial: GoalDraft): boolean => (Object.keys(draft) as (keyof GoalDraft)[]).some((key) => draft[key] !== initial[key]);

/** Accounts that hold a debt: what is in one is never savings. */
const DEBTS: readonly string[] = ['credit_card', 'loan'];

/** The accounts that can feed a goal: those that hold money and feed no other goal. */
export function offeredAccounts(accounts: readonly Account[], goals: readonly GoalView[], editedId?: number): Account[] {
  const taken = new Set(goals.filter((goal) => goal.id !== editedId).map((goal) => goal.accountId));
  return accounts.filter((account) => !DEBTS.includes(account.accountType ?? '') && !taken.has(account.id));
}

/**
 * What the form shows and would save, given the accounts there are to choose from. A new goal
 * starts on a savings account when one is free; with no account free, it can only be counted by hand.
 */
export function settledDraft(draft: GoalDraft, offered: readonly Account[], editing: boolean): GoalDraft {
  if (draft.source === 'hand') return draft;
  if (offered.length === 0) return { ...draft, source: 'hand', accountId: null };
  const chosen = offered.find((account) => account.id === draft.accountId) ?? (editing ? undefined : offered.find((account) => account.accountType === 'savings'));
  return { ...draft, accountId: chosen?.id ?? null };
}

const targetOf = (draft: GoalDraft): number => parseAmountInput(draft.targetText) ?? 0;
const openingOf = (draft: GoalDraft): number => parseAmountInput(draft.openingText) ?? 0;

/** Why the goal cannot be saved yet, in the order the form asks, or null when it can. */
export type GoalBlocker = 'target' | 'name' | 'account';

export function goalBlockerOf(draft: GoalDraft): GoalBlocker | null {
  if (targetOf(draft) <= 0) return 'target';
  if (draft.name.trim().length < NAME_MIN) return 'name';
  if (draft.source === 'account' && draft.accountId === null) return 'account';
  return null;
}

/** The goal to save. It is kept in its account's currency when it has one. */
export const goalPayloadOf = (draft: GoalDraft, account: Pick<Account, 'currency'> | undefined): NewGoal => ({
  name: draft.name.trim(),
  icon: draft.icon,
  color: toDbColor(draft.color),
  currency: draft.source === 'account' && account ? account.currency : draft.currency,
  targetAmount: targetOf(draft),
  targetDate: draft.targetDate,
  source: draft.source,
  accountId: draft.source === 'account' ? draft.accountId : null,
  openingAmount: openingOf(draft),
});

/**
 * Where the goal would stand if it were saved now, so the form can say what the target and the
 * date come to each month before anything is saved. Null until there is enough to say.
 */
export function draftStanding(draft: GoalDraft, account: Pick<Account, 'balance'> | undefined, saved: GoalView | undefined, today: string): GoalStanding | null {
  if (targetOf(draft) <= 0 || (draft.source === 'account' && !account)) return null;
  // What was put in since the start stays with the goal whatever its opening amount is changed to.
  const putIn = saved ? saved.contributed - saved.openingAmount : 0;
  return goalStanding({
    targetAmount: targetOf(draft),
    targetDate: draft.targetDate,
    source: draft.source,
    contributed: openingOf(draft) + putIn,
    account: draft.source === 'account' ? (account ?? null) : null,
    thisMonth: saved && saved.source === draft.source && saved.accountId === draft.accountId ? saved.thisMonth : 0,
  }, today);
}
