import { useAccounts } from '@/features/accounts';
import { useCategories } from '@/features/categories';
import { useLoanWithStats } from '@/features/loans';
import { useRecurringRule } from '@/features/recurring';
import { useTransactionById } from '@/features/transactions/hooks/transactions';
import { useTransactionForm } from '@/features/transactions/hooks/useTransactionForm';
import type { TransactionForm, TransactionFormOptions } from '@/features/transactions/hooks/useTransactionForm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import type { ReactTestRenderer } from 'react-test-renderer';

const mockWrite = () => ({ isPending: false, mutateAsync: jest.fn() });
jest.mock('@/features/accounts', () => ({ useAccounts: jest.fn() }));
jest.mock('@/features/categories', () => ({ useCategories: jest.fn() }));
jest.mock('@/features/loans', () => ({ useLoanWithStats: jest.fn(), repaymentAccounts: jest.requireActual('@/features/loans/loan-rules').repaymentAccounts }));
jest.mock('@/features/people', () => ({ usePersons: () => ({ data: [] }) }));
jest.mock('@/features/recurring', () => ({
  ...jest.requireActual('@/features/recurring/repeat-draft'),
  ...jest.requireActual('@/features/recurring/recurring-view'),
  useRecurringRule: jest.fn(), useCreateRepeating: () => mockWrite(), useUpdateRecurring: () => mockWrite(), useDeleteRecurring: () => mockWrite(),
}));
jest.mock('@/features/transactions/hooks/transactions', () => ({ useTransactionById: jest.fn(), useCreateTransaction: () => mockWrite(), useUpdateTransaction: () => mockWrite(), useDeleteTransaction: () => mockWrite() }));

const answer = (hook: unknown, data: unknown) => (hook as jest.Mock).mockReturnValue({ data, isSuccess: data !== undefined, isPending: data === undefined });

const ACCOUNTS = [
  { id: 1, name: 'Main', currency: 'INR', balance: 0, isDefault: true, accountType: 'bank' },
  { id: 2, name: 'Cash', currency: 'INR', balance: 0, isDefault: false, accountType: 'cash' },
  { id: 3, name: 'Dollars', currency: 'USD', balance: 0, isDefault: false, accountType: 'bank' },
];
const CATEGORIES = [{ id: 1, name: 'Food', type: 'DR', isSystem: false }, { id: 2, name: 'Rent', type: 'DR', isSystem: false }, { id: 3, name: 'Gifts', type: 'CR', isSystem: false }];
const RULE = {
  id: 9, type: 'DR', amount: 500, accountId: 2, toAccountId: null, categoryId: 2, personId: null, note: '', time: '09:00',
  cadence: 'month', anchorDate: '2026-12-01', nextDue: '2027-01-01', mode: 'ask', ends: 'never', endDate: null, endTimes: null, occurrences: 1, paused: false,
};
const SAVED = { id: 5, type: 'DR', amount: 50, accountId: 2, toAccountId: null, categoryId: 2, personId: null, loanId: null, note: '', datetime: '2026-12-01T12:00:00.000Z' };

/** Told what the form holds after every render. */
const onRender = jest.fn<void, [TransactionForm]>();
const form = () => onRender.mock.lastCall![0];
let shown: ReactTestRenderer;
function Form(options: TransactionFormOptions) {
  onRender(useTransactionForm(options));
  return null;
}
const show = (options: TransactionFormOptions) => act(async () => {
  if (shown) shown.update(<Form {...options} />);
  else shown = create(<Form {...options} />);
});

beforeEach(() => {
  shown = undefined as unknown as ReactTestRenderer;
  answer(useAccounts, ACCOUNTS);
  answer(useCategories, CATEGORIES);
  answer(useLoanWithStats, undefined);
  answer(useRecurringRule, undefined);
  answer(useTransactionById, undefined);
});
afterEach(() => act(() => shown.unmount()));

it('keeps the account and category of what is being changed when the lists are read after it', async () => {
  answer(useAccounts, undefined);
  answer(useCategories, undefined);
  answer(useRecurringRule, RULE);
  await show({ ruleId: RULE.id });
  answer(useAccounts, ACCOUNTS);
  answer(useCategories, CATEGORIES);
  await show({ ruleId: RULE.id });
  expect(form().account?.name).toBe('Cash');
  expect(form().category?.name).toBe('Rent');
});

it('keeps them when everything was already read, as on opening the same one twice', async () => {
  answer(useTransactionById, SAVED);
  await show({ transactionId: SAVED.id });
  expect([form().account?.name, form().category?.name]).toEqual(['Cash', 'Rent']);
});

it('keeps a category that is no longer offered for its kind, until the kind is changed', async () => {
  answer(useTransactionById, { ...SAVED, categoryId: 3 });
  await show({ transactionId: SAVED.id });
  expect(form().category?.name).toBe('Gifts');
  expect(form().offeredCategories.map((category) => category.name)).toContain('Gifts');
});

it('starts a new entry on the default account and the first category', async () => {
  await show({});
  expect(form().account?.name).toBe('Main');
  expect(form().category?.name).toBe('Food');
});

it('offers a loan’s payment only the accounts in the loan’s currency', async () => {
  answer(useTransactionById, { ...SAVED, loanId: 7 });
  answer(useLoanWithStats, { id: 7, type: 'lend', currency: 'INR', accountId: 2, outstanding: 50 });
  await show({ transactionId: SAVED.id });
  expect(form().offeredAccounts.map((account) => account.name)).toEqual(['Cash', 'Main']);
});
