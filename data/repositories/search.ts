import { desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { db } from '@/data/db/client';
import { accounts, categories, payments, persons } from '@/data/db/schema';
import { containsText } from '@/data/db/sql';
import type { Account } from '@/data/repositories/accounts';
import type { Category } from '@/data/repositories/categories';
import type { Person } from '@/data/repositories/people';
import { TRANSACTION_LIST_SELECT, type TransactionListItem } from '@/data/repositories/transactions';

const toAccounts = alias(accounts, 'to_accounts');

export interface GlobalSearchResults {
  query: string;
  transactions: TransactionListItem[];
  accounts: Account[];
  categories: Category[];
  persons: Person[];
}

/** The most transactions one search returns, newest first. The screen says so when it is reached. */
export const SEARCH_TRANSACTION_LIMIT = 50;

const searchTransactions = async (query: string, limit = SEARCH_TRANSACTION_LIMIT): Promise<TransactionListItem[]> => {
  const result = await db
    .select(TRANSACTION_LIST_SELECT)
    .from(payments)
    .innerJoin(accounts, eq(payments.accountId, accounts.id))
    .innerJoin(categories, eq(payments.categoryId, categories.id))
    .leftJoin(toAccounts, eq(payments.toAccountId, toAccounts.id))
    .leftJoin(persons, eq(payments.personId, persons.id))
    .where(containsText(query, payments.note, accounts.name, categories.name, persons.name))
    .orderBy(desc(payments.datetime), desc(payments.id))
    .limit(limit);

  return result as TransactionListItem[];
};

const searchAccounts = async (query: string): Promise<Account[]> => {
  return db.select().from(accounts).where(containsText(query, accounts.name));
};

const searchCategories = async (query: string): Promise<Category[]> => {
  return db.select().from(categories).where(containsText(query, categories.name));
};

const searchPersons = async (query: string): Promise<Person[]> => {
  return db
    .select()
    .from(persons)
    .where(containsText(query, persons.name, persons.email, persons.company, persons.designation)) as Promise<Person[]>;
};

export const globalSearch = async (query: string): Promise<GlobalSearchResults> => {
  const trimmed = query.trim();
  const [txResults, acctResults, catResults, personResults] = await Promise.all([
    searchTransactions(trimmed),
    searchAccounts(trimmed),
    searchCategories(trimmed),
    searchPersons(trimmed),
  ]);
  return {
    query: trimmed,
    transactions: txResults,
    accounts: acctResults,
    categories: catResults,
    persons: personResults,
  };
};
