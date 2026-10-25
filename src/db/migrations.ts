import type { SQLiteDatabase } from 'expo-sqlite';

import { STARTER_CATEGORIES } from '@/lib/subscription';

export const DATABASE_NAME = 'subscriptions.db';

const DATABASE_VERSION = 7;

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

  if (version === 1) {
    // Units of each currency per 1 USD that the user entered. Missing ones use the app defaults.
    await db.execAsync(`
      CREATE TABLE exchange_rates (
        currency TEXT PRIMARY KEY NOT NULL,
        per_usd REAL NOT NULL CHECK (per_usd > 0)
      );
    `);
    version = 2;
  }

  if (version === 2) {
    // App-wide choices as key and JSON value. Favourites start as the currencies the app offered
    // before the full list, so the old quick picks stay at the top.
    await db.execAsync(`
      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
    await db.runAsync(
      'INSERT INTO app_settings (key, value) VALUES (?, ?)',
      'favourite_currencies',
      JSON.stringify(['USD', 'EUR', 'GBP', 'RUB', 'KZT', 'TRY', 'GEL', 'AMD', 'AED']),
    );
    version = 3;
  }

  if (version === 3) {
    // Optional plan name, such as Pro or Family.
    await db.execAsync(`ALTER TABLE subscriptions ADD COLUMN plan TEXT NOT NULL DEFAULT ''`);
    version = 4;
  }

  if (version === 4) {
    // Optional `YYYY-MM-DD` the subscription started; empty when unknown.
    await db.execAsync(`ALTER TABLE subscriptions ADD COLUMN start_date TEXT NOT NULL DEFAULT ''`);
    version = 5;
  }

  if (version === 5) {
    // Subscription history: when a pause or cancel takes effect, past plans, and a change log.
    await db.execAsync(`
      ALTER TABLE subscriptions ADD COLUMN status_since TEXT NOT NULL DEFAULT '';
      ALTER TABLE subscriptions ADD COLUMN plan_since TEXT NOT NULL DEFAULT '';
      CREATE TABLE past_plans (
        id INTEGER PRIMARY KEY NOT NULL,
        subscription_id INTEGER NOT NULL REFERENCES subscriptions (id) ON DELETE CASCADE,
        plan TEXT NOT NULL,
        amount_minor INTEGER NOT NULL,
        currency TEXT NOT NULL,
        billing_count INTEGER NOT NULL,
        billing_unit TEXT NOT NULL,
        next_charge_date TEXT NOT NULL,
        starts_on TEXT NOT NULL,
        ends_on TEXT NOT NULL
      );
      CREATE TABLE subscription_events (
        id INTEGER PRIMARY KEY NOT NULL,
        subscription_id INTEGER NOT NULL REFERENCES subscriptions (id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        details TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    version = 6;
  }

  if (version === 6) {
    // A plan change can also switch the card it's paid with.
    await db.execAsync(
      `ALTER TABLE past_plans ADD COLUMN payment_method TEXT NOT NULL DEFAULT '';`,
    );
    version = 7;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
