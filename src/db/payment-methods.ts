import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChanged } from '@/db/changes';
import type { PaymentMethod, PaymentMethodInput, PaymentMethodType } from '@/lib/payment-methods';

type Row = {
  id: number;
  name: string;
  type: PaymentMethodType;
  bank: string;
  country: string;
  last4: string;
  expires: string;
  active: number;
};

export async function listPaymentMethods(db: SQLiteDatabase): Promise<PaymentMethod[]> {
  const rows = await db.getAllAsync<Row>(
    `SELECT id, name, type, bank, country, last4, expires, active FROM payment_methods
     ORDER BY active DESC, sort_order, name`,
  );
  return rows.map((row) => ({ ...row, active: row.active === 1 }));
}

/** Saves a new method, or updates the one with `id`. Returns false if the name is taken. */
export async function savePaymentMethod(
  db: SQLiteDatabase,
  input: PaymentMethodInput,
  id?: number,
): Promise<boolean> {
  const name = input.name.trim();
  const taken = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM payment_methods WHERE name = ?',
    name,
  );
  if (taken && taken.id !== id) return false;
  const values = [
    name,
    input.type,
    input.bank.trim(),
    input.country.trim(),
    input.last4.trim(),
    input.expires,
    input.active ? 1 : 0,
  ];
  if (id === undefined) {
    await db.runAsync(
      `INSERT INTO payment_methods (name, type, bank, country, last4, expires, active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM payment_methods))`,
      values,
    );
  } else {
    const before = await db.getFirstAsync<{ name: string }>(
      'SELECT name FROM payment_methods WHERE id = ?',
      id,
    );
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE payment_methods SET name = ?, type = ?, bank = ?, country = ?, last4 = ?,
          expires = ?, active = ? WHERE id = ?`,
        [...values, id],
      );
      // Subscriptions and past plans store the name, so a rename carries over to them.
      if (before && before.name !== name) {
        await db.runAsync(
          'UPDATE subscriptions SET payment_method = ? WHERE payment_method = ?',
          name,
          before.name,
        );
        await db.runAsync(
          'UPDATE past_plans SET payment_method = ? WHERE payment_method = ?',
          name,
          before.name,
        );
      }
    });
  }
  // A rename carries over to subscriptions and their past plans.
  notifyChanged('paymentMethods', 'subscriptions');
  return true;
}

/** Saves a name typed on a subscription as a new method, if it isn't one yet. */
export async function rememberPaymentMethod(db: SQLiteDatabase, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO payment_methods (name, type, sort_order)
     VALUES (?, 'other', (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM payment_methods))`,
    trimmed,
  );
  if (result.changes > 0) notifyChanged('paymentMethods');
}

/** Deletes a method. Subscriptions that used it keep the name as plain text. */
export async function deletePaymentMethod(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM payment_methods WHERE id = ?', id);
  notifyChanged('paymentMethods');
}
