import type { SQLiteDatabase } from 'expo-sqlite';

import { STARTER_CATEGORIES } from '@/lib/subscription';

export const DATABASE_NAME = 'subscriptions.db';

const DATABASE_VERSION = 1;

/** Runs before the app renders (SQLiteProvider `onInit`). Add new steps below, never edit old ones. */
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = result?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE categories (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        sort_order INTEGER NOT NULL
      );
      CREATE TABLE subscriptions (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        amount_minor INTEGER NOT NULL,
        currency TEXT NOT NULL,
        billing_count INTEGER NOT NULL DEFAULT 1,
        billing_unit TEXT NOT NULL CHECK (billing_unit IN ('day', 'week', 'month', 'year')),
        next_charge_date TEXT NOT NULL,
        category TEXT NOT NULL,
        payment_method TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK (status IN ('trial', 'active', 'paused', 'cancelled')),
        notes TEXT NOT NULL DEFAULT '',
        archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    for (const [index, name] of STARTER_CATEGORIES.entries()) {
      await db.runAsync('INSERT INTO categories (name, sort_order) VALUES (?, ?)', name, index);
    }
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
