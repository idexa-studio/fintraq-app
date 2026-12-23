/**
 * Release 2.2.0's migration (0012) over a database as 2.1.0 left it: goals are added and nothing
 * else moves. Runs the real SQL files, in order, on SQLite (Node's own), so what is tested is what
 * a user's phone runs.
 */
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');

const DRIZZLE = join(__dirname, '..', '..', '..', 'drizzle');
const files = readdirSync(DRIZZLE).filter((name) => /^\d{4}_.*\.sql$/.test(name)).sort();
const apply = (db: InstanceType<typeof DatabaseSync>, name: string) =>
  readFileSync(join(DRIZZLE, name), 'utf8').split('--> statement-breakpoint').forEach((statement) => { if (statement.trim()) db.exec(statement); });

const TABLES = ['accounts', 'categories', 'persons', 'loans', 'payments', 'budgets', 'recurring_rules'];

describe('migration 0012 over a 2.1.0 database', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  files.filter((name) => name < '0012').forEach((name) => apply(db, name));

  db.exec(`
    INSERT INTO accounts (id, name, holderName, accountNumber, color, currency, balance, income, expense, account_type, counts_as_spendable) VALUES
      (1, 'Everyday', 'A', '', 1, 'INR', 3240.10, 5000, 1759.90, 'bank', NULL),
      (2, 'Savings', 'A', '', 2, 'INR', 12400, 12400, 0, 'savings', 0);
    INSERT INTO categories (id, name, type, color) VALUES (1, 'Rent', 'DR', 3);
    INSERT INTO persons (id, name, color) VALUES (1, 'Priya', 4);
    INSERT INTO loans (id, person_id, type, principal, currency, account_id, category_id) VALUES (1, 1, 'lend', 300, 'INR', 1, 1);
    INSERT INTO recurring_rules (id, type, amount, account_id, category_id, cadence, anchor_date, time, next_due) VALUES (1, 'DR', 1200, 1, 1, 'month', '2026-10-01', '09:00', '2026-12-01');
    INSERT INTO payments (id, account_id, category_id, amount, type, datetime, note, recurring_rule_id, recurring_date) VALUES
      (1, 1, 1, 1200, 'DR', '2026-11-01T09:00:00.000Z', '', 1, '2026-11-01');
    INSERT INTO budgets (id, category_id, currency, monthly_limit) VALUES (1, 1, 'INR', 2000);
  `);
  const snapshot = () => Object.fromEntries(TABLES.map((table) => [table, db.prepare(`SELECT * FROM ${table} ORDER BY id`).all()]));
  const kept = snapshot();
  apply(db, files.find((name) => name.startsWith('0012_'))!);

  it('keeps every record as it was, and starts with no goals', () => {
    expect(snapshot()).toEqual(kept);
    expect(db.prepare('SELECT COUNT(*) AS n FROM goals').get()).toEqual({ n: 0 });
  });

  it('lets an account feed one goal only, and any number be counted by hand', () => {
    db.exec("INSERT INTO goals (id, name, color, currency, target_amount, account_id) VALUES (1, 'Holiday', 1, 'INR', 30000, 2);");
    expect(() => db.exec("INSERT INTO goals (name, color, currency, target_amount, account_id) VALUES ('Car', 1, 'INR', 90000, 2);")).toThrow(/UNIQUE/);
    db.exec("INSERT INTO goals (name, color, currency, target_amount, source) VALUES ('Bicycle', 1, 'INR', 900, 'hand'), ('Gift', 1, 'INR', 200, 'hand');");
    expect(db.prepare("SELECT COUNT(*) AS n FROM goals WHERE source = 'hand'").get()).toEqual({ n: 2 });
  });

  it('takes a goal’s contributions with it when it is deleted', () => {
    db.exec("INSERT INTO goals (id, name, color, currency, target_amount, source) VALUES (50, 'Short', 1, 'INR', 10, 'hand'); INSERT INTO goal_contributions (goal_id, amount, day) VALUES (50, 5, '2026-12-01'); DELETE FROM goals WHERE id = 50;");
    expect(db.prepare('SELECT COUNT(*) AS n FROM goal_contributions').get()).toEqual({ n: 0 });
  });

  it('refuses a goal counted by hand that also points at an account', () => {
    expect(() => db.exec("INSERT INTO goals (name, color, currency, target_amount, source, account_id) VALUES ('Mixed', 1, 'INR', 100, 'hand', 1);")).toThrow(/CHECK/);
  });

  it('stops a goal, rather than deleting it, when its account goes', () => {
    db.exec('DELETE FROM accounts WHERE id = 2;');
    expect(db.prepare('SELECT source, account_id AS a FROM goals WHERE id = 1').get()).toEqual({ source: 'account', a: null });
  });
});
