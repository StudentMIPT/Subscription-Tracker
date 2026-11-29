import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChanged } from '@/db/changes';
import type { ImportedSubscription } from '@/lib/backup';
import {
  editEvent,
  planSnapshot,
  type HistoryEntry,
  type HistoryEvent,
  type NewPlan,
} from '@/lib/history';
import type { Rates } from '@/lib/currency';
import {
  stopsPaying,
  type BillingUnit,
  type PastPlan,
  type Subscription,
  type SubscriptionInput,
  type SubscriptionStatus,
} from '@/lib/subscription';

type SubscriptionRow = {
  id: number;
  name: string;
  icon: string;
  plan: string;
  amount_minor: number;
  currency: string;
  billing_count: number;
  billing_unit: BillingUnit;
  next_charge_date: string;
  start_date: string;
  category: string;
  subcategory: string;
  payment_method: string;
  status: SubscriptionStatus;
  status_since: string;
  plan_since: string;
  notes: string;
  reminder_days: number | null;
  reminder_style: string | null;
  reminder_note: string;
  variable_amount: number;
  archived: number;
};

const COLUMNS = `id, name, icon, plan, amount_minor, currency, billing_count, billing_unit, next_charge_date, start_date,
  category, subcategory, payment_method, status, status_since, plan_since, notes, reminder_days, reminder_style, reminder_note, variable_amount, archived`;

function fromRow(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    plan: row.plan,
    amountMinor: row.amount_minor,
    currency: row.currency,
    billingCount: row.billing_count,
    billingUnit: row.billing_unit,
    nextChargeDate: row.next_charge_date,
    startDate: row.start_date,
    category: row.category,
    subcategory: row.subcategory,
    paymentMethod: row.payment_method,
    status: row.status,
    statusSince: row.status_since,
    planSince: row.plan_since,
    notes: row.notes,
    reminderDays: row.reminder_days,
    reminderStyle:
      row.reminder_style === 'once' || row.reminder_style === 'untilDone'
        ? row.reminder_style
        : null,
    reminderNote: row.reminder_note ?? '',
    variableAmount: row.variable_amount === 1,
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
    stopsPaying(input.status) ? input.statusSince : '',
    input.subcategory,
    input.icon,
    input.reminderDays,
    input.variableAmount ? 1 : 0,
    input.reminderStyle,
    input.reminderNote.trim(),
  ];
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
      next_charge_date, category, payment_method, status, notes, plan, start_date, status_since,
      subcategory, icon, reminder_days, variable_amount, reminder_style, reminder_note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    toParams(input),
  );
  await addEvent(db, result.lastInsertRowId, { kind: 'created' });
  notifyChanged('subscriptions');
  return result.lastInsertRowId;
}

export async function updateSubscription(
  db: SQLiteDatabase,
  id: number,
  input: SubscriptionInput,
): Promise<void> {
  const before = await getSubscription(db, id);
  await db.runAsync(
    `UPDATE subscriptions SET name = ?, amount_minor = ?, currency = ?, billing_count = ?,
      billing_unit = ?, next_charge_date = ?, category = ?, payment_method = ?, status = ?,
      notes = ?, plan = ?, start_date = ?, status_since = ?, subcategory = ?, icon = ?,
      reminder_days = ?, variable_amount = ?, reminder_style = ?, reminder_note = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [...toParams(input), id],
  );
  if (before) {
    const event = editEvent(before, input, new Date());
    if (event) await addEvent(db, id, event);
  }
  notifyChanged('subscriptions');
}

/**
 * Moves the current plan into the past and continues with `next` from `startsOn`, which is also
 * the first charge on the new plan.
 */
export async function changePlan(
  db: SQLiteDatabase,
  id: number,
  next: NewPlan,
  startsOn: string,
): Promise<void> {
  const current = await getSubscription(db, id);
  if (!current) return;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO past_plans (subscription_id, plan, amount_minor, currency, billing_count,
        billing_unit, next_charge_date, starts_on, ends_on, payment_method)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      current.plan,
      current.amountMinor,
      current.currency,
      current.billingCount,
      current.billingUnit,
      current.nextChargeDate,
      current.planSince,
      startsOn,
      current.paymentMethod,
    );
    await db.runAsync(
      `UPDATE subscriptions SET plan = ?, amount_minor = ?, currency = ?, billing_count = ?,
        billing_unit = ?, next_charge_date = ?, plan_since = ?, payment_method = ?,
        updated_at = datetime('now')
       WHERE id = ?`,
      next.plan.trim(),
      next.amountMinor,
      next.currency,
      next.billingCount,
      next.billingUnit,
      startsOn,
      startsOn,
      (next.paymentMethod ?? current.paymentMethod).trim(),
      id,
    );
    await addEvent(db, id, {
      kind: 'planChanged',
      date: startsOn,
      from: planSnapshot(current),
      to: {
        ...next,
        plan: next.plan.trim(),
        paymentMethod: (next.paymentMethod ?? current.paymentMethod).trim(),
      },
    });
  });
  notifyChanged('subscriptions');
}

type PastPlanRow = {
  subscription_id: number;
  plan: string;
  amount_minor: number;
  currency: string;
  billing_count: number;
  billing_unit: BillingUnit;
  next_charge_date: string;
  starts_on: string;
  ends_on: string;
  payment_method: string;
};

const PAST_PLAN_COLUMNS = `subscription_id, plan, amount_minor, currency, billing_count, billing_unit,
  next_charge_date, starts_on, ends_on, payment_method`;

function toPastPlan(row: PastPlanRow): PastPlan {
  return {
    plan: row.plan,
    amountMinor: row.amount_minor,
    currency: row.currency,
    paymentMethod: row.payment_method,
    billingCount: row.billing_count,
    billingUnit: row.billing_unit,
    nextChargeDate: row.next_charge_date,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
  };
}

export async function listPastPlans(db: SQLiteDatabase, id: number): Promise<PastPlan[]> {
  const rows = await db.getAllAsync<PastPlanRow>(
    `SELECT ${PAST_PLAN_COLUMNS} FROM past_plans WHERE subscription_id = ? ORDER BY ends_on DESC, id DESC`,
    id,
  );
  return rows.map(toPastPlan);
}

/** Past plans of every subscription, by subscription id. */
export async function listAllPastPlans(db: SQLiteDatabase): Promise<Map<number, PastPlan[]>> {
  const rows = await db.getAllAsync<PastPlanRow>(
    `SELECT ${PAST_PLAN_COLUMNS} FROM past_plans ORDER BY ends_on DESC, id DESC`,
  );
  const result = new Map<number, PastPlan[]>();
  for (const row of rows) {
    const list = result.get(row.subscription_id) ?? [];
    list.push(toPastPlan(row));
    result.set(row.subscription_id, list);
  }
  return result;
}

/** Everything that happened to a subscription, newest first. */
export async function listEvents(db: SQLiteDatabase, id: number): Promise<HistoryEntry[]> {
  const rows = await db.getAllAsync<{ id: number; details: string; created_at: string }>(
    `SELECT id, details, created_at FROM subscription_events
     WHERE subscription_id = ? ORDER BY created_at DESC, id DESC`,
    id,
  );
  return rows.flatMap((row) => {
    try {
      return [{ id: row.id, at: row.created_at, event: JSON.parse(row.details) as HistoryEvent }];
    } catch {
      return [];
    }
  });
}

async function addEvent(db: SQLiteDatabase, id: number, event: HistoryEvent): Promise<void> {
  await db.runAsync(
    'INSERT INTO subscription_events (subscription_id, kind, details) VALUES (?, ?, ?)',
    id,
    event.kind,
    JSON.stringify(event),
  );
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
  await addEvent(db, id, { kind: archived ? 'archived' : 'unarchived' });
  notifyChanged('subscriptions');
}

export async function deleteSubscription(db: SQLiteDatabase, id: number): Promise<void> {
  // Foreign keys are off by default in SQLite, so remove the history explicitly. One transaction,
  // so a failure can't leave history behind without its subscription.
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM past_plans WHERE subscription_id = ?', id);
    await db.runAsync('DELETE FROM subscription_events WHERE subscription_id = ?', id);
    await db.runAsync('DELETE FROM payments WHERE subscription_id = ?', id);
    await db.runAsync('DELETE FROM subscriptions WHERE id = ?', id);
  });
  notifyChanged('subscriptions', 'payments');
}

/** Adds every imported subscription in one transaction, plus any category the app doesn't have. */
export async function importSubscriptions(
  db: SQLiteDatabase,
  items: ImportedSubscription[],
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      await db.runAsync(
        `INSERT OR IGNORE INTO categories (name, parent_id, sort_order)
         VALUES (?, 0, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories))`,
        item.category,
      );
      if (item.subcategory) {
        await db.runAsync(
          `INSERT OR IGNORE INTO categories (name, parent_id, sort_order)
           SELECT ?, id, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories)
           FROM categories WHERE parent_id = 0 AND name = ?`,
          item.subcategory,
          item.category,
        );
      }
      await db.runAsync(
        `INSERT INTO subscriptions (name, amount_minor, currency, billing_count, billing_unit,
          next_charge_date, category, payment_method, status, notes, plan, start_date,
          status_since, subcategory, icon, reminder_days, variable_amount, reminder_style,
          reminder_note, archived)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [...toParams(item), item.archived ? 1 : 0],
      );
    }
  });
  notifyChanged('subscriptions', 'categories');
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
  notifyChanged('rates');
}
