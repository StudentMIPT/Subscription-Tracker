/**
 * All user-facing strings live here so a translation can be added later by
 * providing another object with the same shape.
 */
import type { BillingPreset, BillingUnit, SubscriptionStatus } from '@/lib/subscription';

export const strings = {
  tabs: {
    subscriptions: 'Subscriptions',
    analytics: 'Analytics',
  },
  list: {
    title: 'Subscriptions',
    add: 'Add',
    emptyTitle: 'Subscriptions',
    emptyMessage: 'No subscriptions yet. Tap Add to track your first one.',
    perMonth: 'per month',
    activeCount: (n: number) => (n === 1 ? '1 active' : `${n} active`),
    showArchived: (n: number) => `Show archived (${n})`,
    hideArchived: 'Hide archived',
    archived: 'Archived',
  },
  row: {
    today: 'Today',
    tomorrow: 'Tomorrow',
    inDays: (n: number) => `In ${n} days`,
    noDate: 'No date',
  },
  form: {
    newTitle: 'New subscription',
    editTitle: 'Edit subscription',
    cancel: 'Cancel',
    save: 'Save',
    name: 'Name',
    namePlaceholder: 'Netflix',
    price: 'Price',
    billing: 'Billing period',
    every: 'Every',
    nextCharge: 'Next charge',
    changeDate: 'Change',
    doneDate: 'Done',
    category: 'Category',
    status: 'Status',
    paymentMethod: 'Payment method',
    paymentMethodPlaceholder: 'Visa •• 4242',
    notes: 'Notes',
    notesPlaceholder: 'Shared with family, promo price until March…',
    archive: 'Archive',
    unarchive: 'Move back to list',
    delete: 'Delete subscription',
    deleteConfirmTitle: 'Delete subscription?',
    deleteConfirmMessage: 'This cannot be undone. Archive it instead to keep its history.',
    notFound: 'This subscription no longer exists.',
    errors: {
      name: 'Enter a name.',
      price: 'Enter a price like 9.99.',
      count: 'Enter a whole number from 1 to 999.',
      date: 'Pick a date.',
    },
  },
  analytics: {
    title: 'Analytics',
    emptyMessage: 'Add an active subscription to see where your money goes.',
    perMonth: 'per month',
    perYear: (amount: string) => `${amount} per year`,
    byCategory: 'By category',
    nextMonths: 'Charges in the next 6 months',
    mostExpensive: 'Most expensive',
    monthlyEquivalent: (amount: string) => `${amount}/mo`,
  },
  reminders: {
    channelName: 'Reminders',
    charge: {
      title: (name: string) => `${name} renews in 3 days`,
      body: (price: string, date: string) => `${price} will be charged on ${date}.`,
    },
    trial: {
      title: (name: string) => `${name} trial ends tomorrow`,
      body: (price: string, date: string) =>
        `You'll be charged ${price} on ${date} unless you cancel.`,
    },
  },
  presets: {
    weekly: 'Weekly',
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    yearly: 'Yearly',
    custom: 'Custom',
  } satisfies Record<BillingPreset, string>,
  units: {
    day: (n: number) => (n === 1 ? 'day' : 'days'),
    week: (n: number) => (n === 1 ? 'week' : 'weeks'),
    month: (n: number) => (n === 1 ? 'month' : 'months'),
    year: (n: number) => (n === 1 ? 'year' : 'years'),
  } satisfies Record<BillingUnit, (n: number) => string>,
  statuses: {
    trial: 'Trial',
    active: 'Active',
    paused: 'Paused',
    cancelled: 'Cancelled',
  } satisfies Record<SubscriptionStatus, string>,
};

/** "Monthly", "Yearly", or "Every 2 weeks". */
export function describeBilling(count: number, unit: BillingUnit): string {
  if (count === 1) {
    const single: Record<BillingUnit, string> = {
      day: 'Daily',
      week: strings.presets.weekly,
      month: strings.presets.monthly,
      year: strings.presets.yearly,
    };
    return single[unit];
  }
  if (count === 3 && unit === 'month') return strings.presets.quarterly;
  return `${strings.form.every} ${count} ${strings.units[unit](count)}`;
}
