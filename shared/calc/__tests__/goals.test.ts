import { goalPercent, goalPlan, goalStanding, monthsUntil, setAsideEach } from '@/shared/calc/goals';
import type { GoalTerms } from '@/shared/calc/goals';

const TODAY = '2026-12-23';
const goal = (over: Partial<GoalTerms> = {}): GoalTerms => ({ targetAmount: 3000, targetDate: '2027-06-23', source: 'account', contributed: 0, account: { balance: 900 }, thisMonth: 0, ...over });

describe('monthsUntil', () => {
  it('counts calendar months, this one and the date’s own included', () => {
    expect(monthsUntil(TODAY, '2027-06-23')).toBe(7);
    expect(monthsUntil(TODAY, '2027-06-01')).toBe(7);
    expect(monthsUntil(TODAY, '2027-01-02')).toBe(2);
  });

  it('is one in the date’s own month, today included', () => {
    expect(monthsUntil(TODAY, TODAY)).toBe(1);
    expect(monthsUntil(TODAY, '2026-12-31')).toBe(1);
  });

  it('does not change halfway through a month', () => {
    expect(monthsUntil('2026-12-01', '2027-06-15')).toBe(monthsUntil('2026-12-31', '2027-06-15'));
  });

  it('is null once the day has passed', () => {
    expect(monthsUntil(TODAY, '2026-12-22')).toBeNull();
  });
});

describe('setAsideEach', () => {
  it('rounds up to the cent, so the months add up to what is left', () => {
    expect(setAsideEach(1800, 6)).toBe(300);
    expect(setAsideEach(100, 3)).toBe(33.34);
    expect(setAsideEach(0.1 + 0.2, 3)).toBe(0.1);
  });
});

describe('goalStanding', () => {
  it('reads what is saved from the account, and shares what is left over the months', () => {
    expect(goalStanding(goal(), TODAY)).toEqual({ state: 'saving', saved: 900, share: 0.3, left: 2100, monthsLeft: 7, dueNow: 300, perMonth: 300 });
  });

  it('reads what is saved from the hand count when that is the source, whatever an account holds', () => {
    expect(goalStanding(goal({ source: 'hand', contributed: 200, account: null }), TODAY)).toMatchObject({ state: 'saving', saved: 200, left: 2800, perMonth: 400 });
  });

  it('takes off this month’s share what has gone in already, and leaves the other months as they were', () => {
    expect(goalStanding(goal({ account: { balance: 1000 }, thisMonth: 100 }), TODAY)).toMatchObject({ dueNow: 200, perMonth: 300 });
    expect(goalStanding(goal({ account: { balance: 1200 }, thisMonth: 300 }), TODAY)).toMatchObject({ dueNow: 0, perMonth: 300 });
  });

  it('asks less of the months ahead after more than this month’s share', () => {
    expect(goalStanding(goal({ account: { balance: 1800 }, thisMonth: 900 }), TODAY)).toMatchObject({ dueNow: 0, perMonth: 200 });
  });

  it('shares over every month what was taken out this month', () => {
    expect(goalStanding(goal({ account: { balance: 200 }, thisMonth: -700 }), TODAY)).toMatchObject({ dueNow: 400, perMonth: 400 });
  });

  it('asks for all that is left in the last month', () => {
    expect(goalStanding(goal({ targetDate: '2026-12-31', account: { balance: 1000 }, thisMonth: 100 }), TODAY)).toMatchObject({ monthsLeft: 1, dueNow: 2000, perMonth: null });
  });

  it('has nothing to set aside each month without a date', () => {
    expect(goalStanding(goal({ targetDate: null }), TODAY)).toMatchObject({ state: 'saving', left: 2100, monthsLeft: null, dueNow: null, perMonth: null });
  });

  it('is late once the date passes, and asks for nothing each month', () => {
    expect(goalStanding(goal({ targetDate: '2026-12-22' }), TODAY)).toMatchObject({ state: 'late', left: 2100, dueNow: null, perMonth: null });
  });

  it('is reached at the target and past it, whatever the date', () => {
    expect(goalStanding(goal({ account: { balance: 3000 } }), TODAY)).toMatchObject({ state: 'reached', left: 0, share: 1, perMonth: null });
    expect(goalStanding(goal({ account: { balance: 4000 }, targetDate: '2026-01-01' }), TODAY)).toMatchObject({ state: 'reached', saved: 4000, share: 1 });
  });

  it('is not held back from its target by the errors of adding decimals', () => {
    expect(goalStanding(goal({ targetAmount: 0.3, account: { balance: 0.1 + 0.7 - 0.5 } }), TODAY).state).toBe('reached');
  });

  it('counts an account below zero as nothing saved', () => {
    expect(goalStanding(goal({ account: { balance: -250 } }), TODAY)).toMatchObject({ saved: 0, share: 0, left: 3000, perMonth: 428.57 });
  });

  it('stops when its account was deleted', () => {
    expect(goalStanding(goal({ account: null }), TODAY)).toMatchObject({ state: 'stopped', perMonth: null });
  });
});

describe('goalPlan', () => {
  const plan = (terms: GoalTerms, history: { month: string; amount: number }[] = []) => goalPlan(terms, goalStanding(terms, TODAY), history, TODAY);
  const kinds = (terms: GoalTerms) => plan(terms).map((step) => step.kind);
  const HISTORY = [{ month: '2026-12', amount: 100 }, { month: '2026-11', amount: 300 }, { month: '2026-10', amount: 300 }];

  it('runs from what was there, through each month, to the target, and adds up to it', () => {
    expect(plan(goal({ account: { balance: 1000 }, thisMonth: 100 }), HISTORY)).toEqual([
      { kind: 'before', amount: 300 },
      { kind: 'month', month: '2026-10', amount: 300 },
      { kind: 'month', month: '2026-11', amount: 300 },
      { kind: 'now', month: '2026-12', amount: 100, due: 200 },
      { kind: 'next', month: '2027-01', amount: 300 },
      { kind: 'then', months: 5, amount: 300 },
      { kind: 'target', amount: 3000, day: '2027-06-23', reached: false },
    ]);
  });

  it('sums what is older than three months into the first step, and lists a month that took money out', () => {
    const steps = plan(goal({ account: { balance: 1200 } }), [{ month: '2026-08', amount: 100 }, { month: '2026-09', amount: 500 }, { month: '2026-10', amount: -50 }, { month: '2026-11', amount: 650 }]);
    expect(steps.slice(0, 4)).toEqual([
      { kind: 'before', amount: 100 }, { kind: 'month', month: '2026-09', amount: 500 }, { kind: 'month', month: '2026-10', amount: -50 }, { kind: 'month', month: '2026-11', amount: 650 },
    ]);
  });

  it('has only what is left ahead of it without a date, or once the date has passed', () => {
    expect(plan(goal({ targetDate: null })).slice(1)).toEqual([{ kind: 'now', month: '2026-12', amount: 0, due: null }, { kind: 'left', amount: 2100 }]);
    expect(plan(goal({ targetDate: '2026-12-01' })).at(-1)).toEqual({ kind: 'left', amount: 2100 });
  });

  it('lists only the months there are', () => {
    expect(kinds(goal({ targetDate: '2026-12-31' }))).toEqual(['before', 'now', 'target']);
    expect(kinds(goal({ targetDate: '2027-01-15' }))).toEqual(['before', 'now', 'next', 'target']);
  });

  it('ends at the target once reached, and is empty when stopped', () => {
    expect(plan(goal({ account: { balance: 3000 }, thisMonth: 100 }), HISTORY).slice(-2)).toEqual([{ kind: 'month', month: '2026-12', amount: 100 }, { kind: 'target', amount: 3000, day: null, reached: true }]);
    expect(plan(goal({ account: null }), HISTORY)).toEqual([]);
  });
});

describe('goalPercent', () => {
  it('never says 100 before the target is met', () => {
    expect(goalPercent(0.999)).toBe(99);
    expect(goalPercent(0.29)).toBe(29);
    expect(goalPercent(1)).toBe(100);
  });
});
