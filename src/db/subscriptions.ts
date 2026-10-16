import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  BillingUnit,
  Subscription,
  SubscriptionInput,
  SubscriptionStatus,
} from '@/lib/subscription';

type SubscriptionRow = {
  id: number;
  name: string;
  amount_minor: number;
  currency: string;
  billing_count: number;
  billing_unit: BillingUnit;
  next_charge_date: string;
  category: string;
  payment_method: string;
  status: SubscriptionStatus;
  notes: string;
  archived: number;
};

const COLUMNS = `id, name, amount_minor, currency, billing_count, billing_unit, next_charge_date,
  category, payment_method, status, notes, archived`;

function fromRow(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    name: row.name,
    amountMinor: row.amount_minor,
    currency: row.currency,
    billingCount: row.billing_count,
    billingUnit: row.billing_unit,
    nextChargeDate: row.next_charge_date,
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
  ];
}

// Screens re-read the list whenever any write happens, wherever it came from.
const listeners = new Set<() => void>();

export function onSubscriptionsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyChanged() {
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
      next_charge_date, category, payment_method, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      notes = ?, updated_at = datetime('now')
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
