import type { SQLiteDatabase } from 'expo-sqlite';

import type { ImportedSubscription } from '@/lib/backup';
import type { Rates } from '@/lib/currency';
import type {
  BillingUnit,
  Subscription,
  SubscriptionInput,
  SubscriptionStatus,
} from '@/lib/subscription';

type SubscriptionRow = {
  id: number;
  name: string;
  plan: string;
  amount_minor: number;
  currency: string;
  billing_count: number;
  billing_unit: BillingUnit;
  next_charge_date: string;
  start_date: string;
  category: string;
  payment_method: string;
  status: SubscriptionStatus;
  notes: string;
  archived: number;
};

const COLUMNS = `id, name, plan, amount_minor, currency, billing_count, billing_unit, next_charge_date, start_date,
  category, payment_method, status, notes, archived`;

function fromRow(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    name: row.name,
    plan: row.plan,
    amountMinor: row.amount_minor,
    currency: row.currency,
    billingCount: row.billing_count,
    billingUnit: row.billing_unit,
    nextChargeDate: row.next_charge_date,
    startDate: row.start_date,
    category: row.category,
    paymentMethod: row.payment_method,
    status: row.status,
    notes: row.notes,
    archived: row.archived === 1,
  };
}

function toParams(input: SubscriptionInput) {
  return [
    input.name.trim(),
    input.amountMinor,
    input.currency,
    input.billingCount,
    input.billingUnit,
    input.nextChargeDate,
    input.category,
    input.paymentMethod.trim(),
    input.status,
    input.notes.trim(),
    input.plan.trim(),
    input.startDate,
  ];
}

// Screens re-read their data whenever any write happens, wherever it came from.
const listeners = new Set<() => void>();

export function onSubscriptionsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyChanged() {
  listeners.forEach((listener) => listener());
}

export async function listSubscriptions(db: SQLiteDatabase): Promise<Subscription[]> {
  const rows = await db.getAllAsync<SubscriptionRow>(`SELECT ${COLUMNS} FROM subscriptions`);
  return rows.map(fromRow);
}

export async function getSubscription(
  db: SQLiteDatabase,
  id: number,
): Promise<Subscription | null> {
  const row = await db.getFirstAsync<SubscriptionRow>(
    `SELECT ${COLUMNS} FROM subscriptions WHERE id = ?`,
    id,
  );
  return row ? fromRow(row) : null;
}

export async function createSubscription(
  db: SQLiteDatabase,
  input: SubscriptionInput,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO subscriptions (name, amount_minor, currency, billing_count, billing_unit,
      next_charge_date, category, payment_method, status, notes, plan, start_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    toParams(input),
  );
  notifyChanged();
  return result.lastInsertRowId;
}

export async function updateSubscription(
  db: SQLiteDatabase,
  id: number,
  input: SubscriptionInput,
): Promise<void> {
  await db.runAsync(
    `UPDATE subscriptions SET name = ?, amount_minor = ?, currency = ?, billing_count = ?,
      billing_unit = ?, next_charge_date = ?, category = ?, payment_method = ?, status = ?,
      notes = ?, plan = ?, start_date = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [...toParams(input), id],
  );
  notifyChanged();
}

export async function setSubscriptionArchived(
  db: SQLiteDatabase,
  id: number,
  archived: boolean,
): Promise<void> {
  await db.runAsync(
    `UPDATE subscriptions SET archived = ?, updated_at = datetime('now') WHERE id = ?`,
    archived ? 1 : 0,
    id,
  );
  notifyChanged();
}

export async function deleteSubscription(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM subscriptions WHERE id = ?', id);
  notifyChanged();
}

export async function listCategories(db: SQLiteDatabase): Promise<string[]> {
  const rows = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM categories ORDER BY sort_order, name',
  );
  return rows.map((row) => row.name);
}

/** Adds every imported subscription in one transaction, plus any category the app doesn't have. */
export async function importSubscriptions(
  db: SQLiteDatabase,
  items: ImportedSubscription[],
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      await db.runAsync(
        `INSERT OR IGNORE INTO categories (name, sort_order)
         VALUES (?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories))`,
        item.category,
      );
      await db.runAsync(
        `INSERT INTO subscriptions (name, amount_minor, currency, billing_count, billing_unit,
          next_charge_date, category, payment_method, status, notes, plan, start_date, archived)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...toParams(item), item.archived ? 1 : 0],
      );
    }
  });
  notifyChanged();
}

/** Only the rates the user entered; combine with the defaults via `withDefaultRates`. */
export async function listCustomRates(db: SQLiteDatabase): Promise<Rates> {
  const rows = await db.getAllAsync<{ currency: string; per_usd: number }>(
    'SELECT currency, per_usd FROM exchange_rates',
  );
  return Object.fromEntries(rows.map((row) => [row.currency, row.per_usd]));
}

/** Saves the user's rate for a currency, or goes back to the default when `perUsd` is null. */
export async function setCustomRate(
  db: SQLiteDatabase,
  currency: string,
  perUsd: number | null,
): Promise<void> {
  if (perUsd === null) {
    await db.runAsync('DELETE FROM exchange_rates WHERE currency = ?', currency);
  } else {
    await db.runAsync(
      `INSERT INTO exchange_rates (currency, per_usd) VALUES (?, ?)
       ON CONFLICT (currency) DO UPDATE SET per_usd = excluded.per_usd`,
      currency,
      perUsd,
    );
  }
  notifyChanged();
}
