import type { GoalWithSource } from '@/data/repositories/goals';
import { byDate, goalView } from '@/features/goals/goal-view';

const TODAY = '2026-12-23';
const goal = (over: Partial<GoalWithSource> = {}): GoalWithSource => ({
  id: 1, name: 'Holiday', icon: 'airplane', color: 1, currency: 'USD', targetAmount: 3000, targetDate: '2027-06-23', source: 'account', accountId: 2, openingAmount: 0, contributed: 0, thisMonth: 0, reachedOn: null, createdAt: '', updatedAt: '',
  account: { name: 'Savings', currency: 'USD', balance: 900 }, ...over,
});

describe('goalView', () => {
  it('carries where the goal stands and the account that feeds it', () => {
    expect(goalView(goal(), TODAY)).toMatchObject({ accountName: 'Savings', state: 'saving', saved: 900, left: 2100, dueNow: 300, perMonth: 300 });
  });

  it('is read in its account’s currency, and in its own without one', () => {
    expect(goalView(goal({ account: { name: 'Savings', currency: 'INR', balance: 0 } }), TODAY).currency).toBe('INR');
    expect(goalView(goal({ source: 'hand', accountId: null, account: null, contributed: 5 }), TODAY)).toMatchObject({ currency: 'USD', accountName: null, saved: 5 });
  });
});

describe('byDate', () => {
  it('puts what needs a look first, then the soonest date, then no date, then what is reached', () => {
    const views = [
      goal({ id: 1, account: { name: 'A', currency: 'USD', balance: 3000 } }),
      goal({ id: 2, targetDate: null }),
      goal({ id: 3, targetDate: '2028-01-01' }),
      goal({ id: 4, targetDate: '2027-02-01' }),
      goal({ id: 5, targetDate: '2026-01-01' }),
      goal({ id: 6, account: null }),
    ].map((g) => goalView(g, TODAY));
    expect(byDate(views).map((v) => v.id)).toEqual([6, 5, 4, 3, 2, 1]);
  });
});
