/** Subscriptions to and from CSV, for backup, restore and editing in a spreadsheet. */
import { CURRENCIES } from '@/constants/currency';
import { strings } from '@/i18n/en';
import { parseCsv, toCsv } from '@/lib/csv';
import { REMINDER_OFF } from '@/lib/reminders';
import {
  BILLING_UNITS,
  STATUSES,
  parseAmount,
  parseDateString,
  type BillingUnit,
  type Subscription,
  type SubscriptionInput,
  type SubscriptionStatus,
} from '@/lib/subscription';

export const CSV_COLUMNS = [
  'name',
  'icon',
  'plan',
  'price',
  'currency',
  'billing_count',
  'billing_unit',
  'next_charge_date',
  'start_date',
  'category',
  'subcategory',
  'payment_method',
  'status',
  'status_since',
  'notes',
  'reminder_days',
  'reminder_style',
  'reminder_note',
  'variable_amount',
  'archived',
] as const;

type Column = (typeof CSV_COLUMNS)[number];

export type ImportedSubscription = SubscriptionInput & { archived: boolean };

export type ImportError = { line: number; message: string };

export type ImportResult = { items: ImportedSubscription[]; errors: ImportError[] };

/** "off", a whole number of days, or empty (or anything else) for the Settings default. */
function parseReminderDays(text: string): number | null {
  const value = text.trim().toLowerCase();
  if (value === 'off') return REMINDER_OFF;
  return /^\d{1,3}$/.test(value) ? Number(value) : null;
}

/** "once", "until done", or empty (or anything else) for the Settings default. */
function parseReminderStyle(text: string): 'once' | 'untilDone' | null {
  const value = text
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, '');
  if (value === 'once') return 'once';
  return value === 'untildone' ? 'untilDone' : null;
}

export function subscriptionsToCsv(subs: Subscription[]): string {
  const rows = subs.map((s) => {
    const values: Record<Column, string> = {
      name: s.name,
      icon: s.icon,
      plan: s.plan,
      // Always a point, whatever the phone's format, so the file reads the same everywhere.
      price: (s.amountMinor / 100).toFixed(2),
      currency: s.currency,
      billing_count: String(s.billingCount),
      billing_unit: s.billingUnit,
      next_charge_date: s.nextChargeDate,
      start_date: s.startDate,
      category: s.category,
      subcategory: s.subcategory,
      payment_method: s.paymentMethod,
      status: s.status,
      status_since: s.statusSince,
      notes: s.notes,
      reminder_days:
        s.reminderDays === null
          ? ''
          : s.reminderDays === REMINDER_OFF
            ? 'off'
            : String(s.reminderDays),
      reminder_style:
        s.reminderStyle === 'untilDone' ? 'until done' : s.reminderStyle === 'once' ? 'once' : '',
      reminder_note: s.reminderNote,
      variable_amount: s.variableAmount ? 'yes' : 'no',
      archived: s.archived ? 'yes' : 'no',
    };
    return CSV_COLUMNS.map((column) => values[column]);
  });
  return toCsv([[...CSV_COLUMNS], ...rows]);
}

/**
 * Reads a CSV with a header row. Columns can be in any order; only `name`, `price` and
 * `next_charge_date` are required, the rest fall back to the same defaults as the add form.
 * Rows that can't be read are reported with their line number and skipped.
 */
export function subscriptionsFromCsv(text: string, defaultCategory: string): ImportResult {
  const rows = parseCsv(text);
  if (rows.length === 0) return { items: [], errors: [{ line: 1, message: strings.csv.empty }] };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const missing = (['name', 'price', 'next_charge_date'] as const).filter(
    (c) => !header.includes(c),
  );
  if (missing.length > 0) {
    return {
      items: [],
      errors: [{ line: 1, message: strings.csv.missingColumns(missing.join(', ')) }],
    };
  }

  const items: ImportedSubscription[] = [];
  const errors: ImportError[] = [];

  rows.slice(1).forEach((row, index) => {
    const line = index + 2;
    const get = (column: Column) => {
      const at = header.indexOf(column);
      return at === -1 ? '' : (row[at] ?? '').trim();
    };

    const name = get('name');
    const amountMinor = parseAmount(get('price'));
    const currency = (get('currency') || 'USD').toUpperCase();
    const countText = get('billing_count') || '1';
    const billingCount = Number(countText);
    const billingUnit = (get('billing_unit') || 'month').toLowerCase() as BillingUnit;
    const nextChargeDate = get('next_charge_date');
    const startDate = get('start_date');
    const statusSince = get('status_since');
    const status = (get('status') || 'active').toLowerCase() as SubscriptionStatus;
    const archived = ['yes', 'true', '1'].includes(get('archived').toLowerCase());

    const problem = (() => {
      if (!name) return strings.csv.name;
      if (amountMinor === null || amountMinor <= 0) return strings.csv.price(get('price'));
      if (!CURRENCIES.includes(currency)) return strings.csv.currency(currency);
      if (!/^\d+$/.test(countText) || billingCount < 1 || billingCount > 999)
        return strings.csv.count(countText);
      if (!BILLING_UNITS.includes(billingUnit))
        return strings.csv.unit(billingUnit, BILLING_UNITS.join(', '));
      if (!parseDateString(nextChargeDate)) return strings.csv.date(nextChargeDate);
      if (startDate && !parseDateString(startDate)) return strings.csv.date(startDate);
      if (statusSince && !parseDateString(statusSince)) return strings.csv.date(statusSince);
      if (!STATUSES.includes(status)) return strings.csv.status(status, STATUSES.join(', '));
      return null;
    })();

    if (problem || amountMinor === null) {
      errors.push({ line, message: problem ?? '' });
      return;
    }

    items.push({
      name,
      icon: get('icon'),
      plan: get('plan'),
      amountMinor,
      currency,
      billingCount,
      billingUnit,
      nextChargeDate,
      startDate,
      category: get('category') || defaultCategory,
      subcategory: get('subcategory'),
      paymentMethod: get('payment_method'),
      status,
      statusSince,
      notes: get('notes'),
      reminderDays: parseReminderDays(get('reminder_days')),
      reminderStyle: parseReminderStyle(get('reminder_style')),
      reminderNote: get('reminder_note'),
      variableAmount: ['yes', 'true', '1'].includes(get('variable_amount').toLowerCase()),
      archived,
    });
  });

  return { items, errors };
}

/** Same name, price, currency, billing and date: treated as already in the app when importing. */
export function isSameSubscription(
  a: Omit<SubscriptionInput, 'notes' | 'paymentMethod' | 'category' | 'status'>,
  b: Omit<SubscriptionInput, 'notes' | 'paymentMethod' | 'category' | 'status'>,
): boolean {
  return (
    a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
    a.amountMinor === b.amountMinor &&
    a.currency === b.currency &&
    a.billingCount === b.billingCount &&
    a.billingUnit === b.billingUnit &&
    a.nextChargeDate === b.nextChargeDate
  );
}
