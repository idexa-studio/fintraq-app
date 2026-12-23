import { moneyBlockerOf, moneyOfferOf } from '@/features/goals/goal-money';

describe('moneyBlockerOf', () => {
  it('asks for an amount, and lets no more out than is there', () => {
    expect(moneyBlockerOf('in', null, 50)).toBe('amount');
    expect(moneyBlockerOf('out', 0, 50)).toBe('amount');
    expect(moneyBlockerOf('in', 900, 50)).toBeNull();
    expect(moneyBlockerOf('out', 50.01, 50)).toBe('tooMuch');
    expect(moneyBlockerOf('out', 0.3, 0.1 + 0.2)).toBeNull();
  });
});

describe('moneyOfferOf', () => {
  it('offers this month’s share, then all that is left', () => {
    expect(moneyOfferOf('in', { saved: 100, left: 900, dueNow: 200 })).toEqual({ kind: 'month', amount: 200 });
    expect(moneyOfferOf('in', { saved: 100, left: 900, dueNow: 0 })).toEqual({ kind: 'left', amount: 900 });
    expect(moneyOfferOf('in', { saved: 100, left: 900, dueNow: 900 })).toEqual({ kind: 'left', amount: 900 });
    expect(moneyOfferOf('in', { saved: 1000, left: 0, dueNow: null })).toBeNull();
  });

  it('offers to take out all of it', () => {
    expect(moneyOfferOf('out', { saved: 100, left: 900, dueNow: 200 })).toEqual({ kind: 'all', amount: 100 });
    expect(moneyOfferOf('out', { saved: 0, left: 900, dueNow: 200 })).toBeNull();
  });
});
