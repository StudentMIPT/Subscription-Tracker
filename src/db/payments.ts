import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChanged } from '@/db/changes';
import { getSubscription } from '@/db/subscriptions';
import { estimateAmount, type Payment } from '@/lib/payments';
import { upcomingChargeDate } from '@/lib/subscription';

type PaymentRow = {
  id: number;
  subscription_id: number;
  paid_on: string;
  amount_minor: number;
  currency: string;
};

/** Bills logged for one subscription, newest first. */
export async function listPayments(db: SQLiteDatabase, subscriptionId: number): Promise<Payment[]> {
  const rows = await db.getAllAsync<PaymentRow>(
    `SELECT id, subscription_id, paid_on, amount_minor, currency FROM payments
     WHERE subscription_id = ? ORDER BY paid_on DESC, id DESC`,
    subscriptionId,
  );
  return rows.map((row) => ({
    id: row.id,
    subscriptionId: row.subscription_id,
    paidOn: row.paid_on,
    amountMinor: row.amount_minor,
    currency: row.currency,
  }));
}

/** Bills logged for every subscription, by subscription id. */
export async function listAllPayments(db: SQLiteDatabase): Promise<Map<number, Payment[]>> {
  const rows = await db.getAllAsync<PaymentRow>(
    `SELECT id, subscription_id, paid_on, amount_minor, currency FROM payments
     ORDER BY paid_on DESC, id DESC`,
  );
  const result = new Map<number, Payment[]>();
  for (const row of rows) {
    const list = result.get(row.subscription_id) ?? [];
    list.push({
      id: row.id,
      subscriptionId: row.subscription_id,
      paidOn: row.paid_on,
      amountMinor: row.amount_minor,
      currency: row.currency,
    });
    result.set(row.subscription_id, list);
  }
  return result;
}

/**
 * Sets a variable subscription's amount to the estimate for its next bill, so totals, the
 * forecast and reminders use it. Not recorded as a price change.
 */
async function refreshEstimate(db: SQLiteDatabase, subscriptionId: number, now: Date) {
  const sub = await getSubscription(db, subscriptionId);
  if (!sub || !sub.variableAmount) return;
  const payments = await listPayments(db, subscriptionId);
  const due = upcomingChargeDate(sub, now) ?? now;
  const estimate = estimateAmount(payments, due, sub.currency, sub.amountMinor);
  if (estimate !== sub.amountMinor) {
    await db.runAsync(
      'UPDATE subscriptions SET amount_minor = ? WHERE id = ?',
      estimate,
      subscriptionId,
    );
  }
}

export async function logPayment(
  db: SQLiteDatabase,
  subscriptionId: number,
  payment: { paidOn: string; amountMinor: number; currency: string },
  now = new Date(),
): Promise<void> {
  await db.runAsync(
    'INSERT INTO payments (subscription_id, paid_on, amount_minor, currency) VALUES (?, ?, ?, ?)',
    subscriptionId,
    payment.paidOn,
    payment.amountMinor,
    payment.currency,
  );
  await refreshEstimate(db, subscriptionId, now);
  // The estimate may have moved the subscription's amount too.
  notifyChanged('payments', 'subscriptions');
}

export async function deletePayment(
  db: SQLiteDatabase,
  payment: Payment,
  now = new Date(),
): Promise<void> {
  await db.runAsync('DELETE FROM payments WHERE id = ?', payment.id);
  await refreshEstimate(db, payment.subscriptionId, now);
  // The estimate may have moved the subscription's amount too.
  notifyChanged('payments', 'subscriptions');
}
