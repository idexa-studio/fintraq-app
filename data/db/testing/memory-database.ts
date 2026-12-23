import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';

/**
 * For tests only: the app's own schema and queries run for real on SQLite (Node's own), through a
 * stand-in for the phone's driver. A test puts it in the place of `@/data/db/client`.
 */

export const sqlite = new DatabaseSync(':memory:');

const prepareSync = (text: string) => ({
  executeSync: (values: SQLInputValue[]) => {
    const statement = sqlite.prepare(text);
    if (statement.columns().length > 0) return { getAllSync: () => statement.all(...values), getFirstSync: () => statement.get(...values) ?? null };
    const { changes, lastInsertRowid } = statement.run(...values);
    return { changes, lastInsertRowId: Number(lastInsertRowid) };
  },
  executeForRawResultSync: (values: SQLInputValue[]) => {
    const statement = sqlite.prepare(text);
    statement.setReturnArrays(true);
    return { getAllSync: () => statement.all(...values) };
  },
});

export const db = drizzle({ prepareSync } as unknown as Parameters<typeof drizzle>[0]);

const MIGRATIONS = join(__dirname, '..', '..', '..', 'drizzle');

/** Applies every migration the app ships, in order. */
export function migrate(): void {
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const files = readdirSync(MIGRATIONS).filter((name) => /^\d{4}_.*\.sql$/.test(name)).sort();
  for (const file of files) {
    for (const statement of readFileSync(join(MIGRATIONS, file), 'utf8').split('--> statement-breakpoint')) {
      if (statement.trim()) sqlite.exec(statement);
    }
  }
}
