import type { Account } from '@/data/repositories/accounts';
import type { GoalView } from '@/features/goals/goal-view';
import { goalView } from '@/features/goals/goal-view';
import { draftOfGoal, draftStanding, goalBlockerOf, goalPayloadOf, isGoalChanged, newGoalDraft, offeredAccounts, settledDraft } from '@/features/goals/goal-form';
import type { GoalDraft } from '@/features/goals/goal-form';
import { OFFERED_COLORS } from '@/shared/contracts/pickers';

const GREEN = OFFERED_COLORS[0].hex;
const TODAY = '2026-12-23';
const account = (id: number, accountType: string, over: Partial<Account> = {}): Account =>
  ({ id, name: `a${id}`, accountType, currency: 'INR', balance: 900, color: 1, isDefault: false, ...over }) as Account;
const goal = (over: Partial<Parameters<typeof goalView>[0]> = {}): GoalView =>
  goalView({
    id: 1, name: 'Holiday', icon: 'airplane', color: 0x0D9488, currency: 'USD', targetAmount: 3000, targetDate: '2027-06-23', source: 'hand', accountId: null, openingAmount: 100, contributed: 900, thisMonth: 200,
    reachedOn: null, createdAt: '', updatedAt: '', account: null, ...over,
  }, TODAY);
const draft = (over: Partial<GoalDraft> = {}): GoalDraft => ({ ...newGoalDraft('USD', GREEN), name: 'Holiday', targetText: '3000', ...over });

const BANK = account(1, 'bank');
const SAVINGS = account(2, 'savings');
const CARD = account(3, 'credit_card');

describe('offeredAccounts', () => {
  it('leaves out debts, and accounts that feed another goal but not the one being changed', () => {
    const feeding = goal({ id: 7, source: 'account', accountId: 2 });
    expect(offeredAccounts([BANK, SAVINGS, CARD], []).map((a) => a.id)).toEqual([1, 2]);
    expect(offeredAccounts([BANK, SAVINGS, CARD], [feeding]).map((a) => a.id)).toEqual([1]);
    expect(offeredAccounts([BANK, SAVINGS, CARD], [feeding], 7).map((a) => a.id)).toEqual([1, 2]);
  });
});

describe('settledDraft', () => {
  it('starts a new goal on a free savings account, and otherwise leaves it to be chosen', () => {
    expect(settledDraft(draft(), [BANK, SAVINGS], false).accountId).toBe(2);
    expect(settledDraft(draft(), [BANK], false).accountId).toBeNull();
    expect(settledDraft(draft({ accountId: 1 }), [BANK, SAVINGS], false).accountId).toBe(1);
  });

  it('never chooses for a saved goal whose account was deleted', () => {
    expect(settledDraft(draft(), [BANK, SAVINGS], true).accountId).toBeNull();
  });

  it('counts by hand when no account is free', () => {
    expect(settledDraft(draft(), [], false)).toMatchObject({ source: 'hand', accountId: null });
  });
});

describe('goalBlockerOf', () => {
  it('asks for a target, a name, then the account', () => {
    expect(goalBlockerOf(newGoalDraft('USD', GREEN))).toBe('target');
    expect(goalBlockerOf(draft({ name: ' ' }))).toBe('name');
    expect(goalBlockerOf(draft())).toBe('account');
    expect(goalBlockerOf(draft({ accountId: 2 }))).toBeNull();
    expect(goalBlockerOf(draft({ source: 'hand' }))).toBeNull();
  });
});

describe('goalPayloadOf', () => {
  it('is kept in its account’s currency', () => {
    expect(goalPayloadOf(draft({ name: ' Holiday ', accountId: 2 }), SAVINGS)).toMatchObject({ name: 'Holiday', source: 'account', accountId: 2, currency: 'INR', targetAmount: 3000 });
  });

  it('points at no account when counted by hand', () => {
    expect(goalPayloadOf(draft({ source: 'hand', accountId: 2, openingText: '150' }), undefined)).toMatchObject({ source: 'hand', accountId: null, currency: 'USD', openingAmount: 150 });
  });

  it('reads a saved goal back unchanged', () => {
    const read = draftOfGoal(goal());
    expect(isGoalChanged(read, draftOfGoal(goal()))).toBe(false);
    expect(goalPayloadOf(read, undefined)).toEqual({ name: 'Holiday', icon: 'airplane', color: 0x0D9488, currency: 'USD', targetAmount: 3000, targetDate: '2027-06-23', source: 'hand', accountId: null, openingAmount: 100 });
  });
});

describe('draftStanding', () => {
  it('says what a target and a date come to before anything is saved', () => {
    expect(draftStanding(draft({ accountId: 2, targetDate: '2027-06-23' }), SAVINGS, undefined, TODAY)).toMatchObject({ saved: 900, perMonth: 300 });
  });

  it('has nothing to say without a target or an account', () => {
    expect(draftStanding(draft({ targetText: '' }), SAVINGS, undefined, TODAY)).toBeNull();
    expect(draftStanding(draft(), undefined, undefined, TODAY)).toBeNull();
  });

  it('keeps what was put in since when the opening amount is changed', () => {
    const saved = goal();
    expect(draftStanding({ ...draftOfGoal(saved), openingText: '0' }, undefined, saved, TODAY)).toMatchObject({ saved: 800 });
    expect(draftStanding(draftOfGoal(saved), undefined, saved, TODAY)).toMatchObject({ saved: saved.saved, dueNow: saved.dueNow, perMonth: saved.perMonth });
  });
});
