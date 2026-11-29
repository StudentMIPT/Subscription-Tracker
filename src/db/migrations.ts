import type { SQLiteDatabase } from 'expo-sqlite';

import { LEGACY_CATEGORIES, STARTER_CATEGORY_TREE } from '@/constants/categories';
import { STARTER_CATEGORIES } from '@/lib/subscription';

export const DATABASE_NAME = 'subscriptions.db';

export const DATABASE_VERSION = 17;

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

  if (version === 7) {
    // Two levels: categories (parent_id 0) and their subcategories. Earlier flat categories move
    // under the new ones; any the user added stay as categories of their own.
    await db.execAsync(`
      CREATE TABLE category_tree (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        parent_id INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL,
        UNIQUE (parent_id, name)
      );
      ALTER TABLE subscriptions ADD COLUMN subcategory TEXT NOT NULL DEFAULT '';
    `);
    for (const [index, group] of STARTER_CATEGORY_TREE.entries()) {
      const { lastInsertRowId } = await db.runAsync(
        'INSERT INTO category_tree (name, parent_id, sort_order) VALUES (?, 0, ?)',
        group.name,
        index,
      );
      for (const [subIndex, name] of group.subcategories.entries()) {
        await db.runAsync(
          'INSERT INTO category_tree (name, parent_id, sort_order) VALUES (?, ?, ?)',
          name,
          lastInsertRowId,
          subIndex,
        );
      }
    }
    const old = await db.getAllAsync<{ name: string }>(
      'SELECT name FROM categories ORDER BY sort_order, name',
    );
    for (const { name } of old) {
      const moved = LEGACY_CATEGORIES[name];
      if (moved) {
        await db.runAsync(
          'UPDATE subscriptions SET category = ?, subcategory = ? WHERE category = ?',
          moved.category,
          moved.subcategory,
          name,
        );
      } else {
        await db.runAsync(
          `INSERT OR IGNORE INTO category_tree (name, parent_id, sort_order)
           VALUES (?, 0, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM category_tree))`,
          name,
        );
      }
    }
    await db.execAsync(`
      DROP TABLE categories;
      ALTER TABLE category_tree RENAME TO categories;
    `);
    version = 8;
  }

  if (version === 8) {
    // Saved payment methods with bank details. Subscriptions keep the method's name, so the
    // methods already typed in become saved ones.
    await db.execAsync(`
      CREATE TABLE payment_methods (
        id INTEGER PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL,
        bank TEXT NOT NULL DEFAULT '',
        country TEXT NOT NULL DEFAULT '',
        last4 TEXT NOT NULL DEFAULT '',
        active INTEGER NOT NULL DEFAULT 1,
        sort_order INTEGER NOT NULL
      );
      INSERT INTO payment_methods (name, type, sort_order)
        SELECT name, 'card', ROW_NUMBER() OVER (ORDER BY name) FROM (
          SELECT DISTINCT TRIM(payment_method) AS name FROM subscriptions
          WHERE TRIM(payment_method) != ''
        );
    `);
    version = 9;
  }

  if (version === 9) {
    // Payment types regrouped: Apple Pay and Google Pay are mobile wallets, PayPal an e-wallet.
    await db.execAsync(`
      UPDATE payment_methods SET type = 'mobileWallet' WHERE type IN ('applePay', 'googlePay');
      UPDATE payment_methods SET type = 'eWallet' WHERE type = 'paypal';
    `);
    version = 10;
  }

  if (version === 10) {
    // Icon colours the user picked, as "#background/#letter"; empty means automatic.
    await db.execAsync(`ALTER TABLE subscriptions ADD COLUMN icon TEXT NOT NULL DEFAULT ''`);
    version = 11;
  }

  if (version === 11) {
    // One snapshot of downloaded exchange rates per day, so past charges can be valued at the
    // rate of their own date. `rates` is JSON: units of each currency per 1 USD.
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS rate_history (
        date TEXT PRIMARY KEY NOT NULL,
        rates TEXT NOT NULL
      );
    `);
    version = 12;
  }

  if (version === 12) {
    // Days before a charge to remind for this subscription: NULL follows Settings, -1 is off.
    await db.execAsync(`ALTER TABLE subscriptions ADD COLUMN reminder_days INTEGER`);
    version = 13;
  }

  if (version === 13) {
    // Bills whose amount differs every time, like electricity, and the payments logged for them.
    await db.execAsync(`
      ALTER TABLE subscriptions ADD COLUMN variable_amount INTEGER NOT NULL DEFAULT 0;
      CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY NOT NULL,
        subscription_id INTEGER NOT NULL REFERENCES subscriptions (id) ON DELETE CASCADE,
        paid_on TEXT NOT NULL,
        amount_minor INTEGER NOT NULL,
        currency TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
    version = 14;
  }

  if (version === 14) {
    // How this subscription reminds: NULL follows Settings, 'once' or 'untilDone'.
    await db.execAsync(`ALTER TABLE subscriptions ADD COLUMN reminder_style TEXT`);
    version = 15;
  }

  if (version === 15) {
    // Your own text shown in this subscription's reminders.
    await db.execAsync(
      `ALTER TABLE subscriptions ADD COLUMN reminder_note TEXT NOT NULL DEFAULT ''`,
    );
    version = 16;
  }

  if (version === 16) {
    // A plan change saved ahead of its date, as JSON, or empty. And a card's expiry, `YYYY-MM`.
    await db.execAsync(`
      ALTER TABLE subscriptions ADD COLUMN scheduled_plan TEXT NOT NULL DEFAULT '';
      ALTER TABLE payment_methods ADD COLUMN expires TEXT NOT NULL DEFAULT '';
    `);
    version = 17;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
