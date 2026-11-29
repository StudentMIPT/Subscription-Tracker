/** What gets written to a subscription's history, and how it reads. No React or database code. */
import { describeBilling, strings } from '@/i18n/en';
import {
  formatMoney,
  stopsPaying,
  toDateString,
  upcomingChargeDate,
  type BillingUnit,
  type Subscription,
  type SubscriptionInput,
} from '@/lib/subscription';
import { formatDate } from '@/lib/locale';

/** The parts of a subscription a Change plan replaces. */
export type NewPlan = {
  plan: string;
  amountMinor: number;
  currency: string;
  billingCount: number;
  billingUnit: BillingUnit;
  /** Missing in plan changes recorded before payment methods were part of a plan. */
  paymentMethod?: string;
};

export type FieldKey =
  | 'name'
  | 'plan'
  | 'price'
  | 'billing'
  | 'nextCharge'
  | 'startDate'
  | 'category'
  | 'status'
  | 'paymentMethod'
  | 'notes';

/** One changed field, with both values already written out for display. */
export type FieldChange = { field: FieldKey; from: string; to: string };

export type HistoryEvent =
  | { kind: 'created' }
  | { kind: 'archived' }
  | { kind: 'unarchived' }
  | { kind: 'edited'; changes: FieldChange[] }
  | { kind: 'planChanged'; date: string; from: NewPlan; to: NewPlan }
  | { kind: 'planScheduled'; date: string; from: NewPlan; to: NewPlan }
  | { kind: 'scheduleCancelled'; date: string };

export type HistoryEntry = { id: number; at: string; event: HistoryEvent };

export function planSnapshot(sub: NewPlan): NewPlan {
  return {
    plan: sub.plan,
    amountMinor: sub.amountMinor,
    currency: sub.currency,
    billingCount: sub.billingCount,
    billingUnit: sub.billingUnit,
    paymentMethod: sub.paymentMethod ?? '',
  };
}

/** "Pro · $20.00 Monthly · Visa •• 4242" */
export function describePlan(plan: NewPlan): string {
  const price = `${formatMoney(plan.amountMinor, plan.currency)} ${describeBilling(
    plan.billingCount,
    plan.billingUnit,
  )}`;
  return [plan.plan, price, plan.paymentMethod].filter(Boolean).join(' · ');
}

/** "Oct 17, 2026", or "17 Oct 2026" where the day comes first. */
export function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return formatDate(date, { month: 'short', day: true, year: true });
}

function describeStatus(sub: Pick<SubscriptionInput, 'status' | 'statusSince'>): string {
  const name = strings.statuses[sub.status];
  return stopsPaying(sub.status) && sub.statusSince
    ? strings.history.statusFrom(name, formatDay(sub.statusSince))
    : name;
}

/** The fields an edit changed, or null when nothing a person would notice changed. */
export function editEvent(
  before: Subscription,
  after: SubscriptionInput,
  today: Date,
): HistoryEvent | null {
  const changes: FieldChange[] = [];
  const compare = (field: FieldKey, from: string, to: string) => {
    if (from !== to) changes.push({ field, from, to });
  };
  const next = (sub: Pick<Subscription, 'nextChargeDate' | 'billingCount' | 'billingUnit'>) => {
    const date = upcomingChargeDate(sub, today);
    return formatDay(date ? toDateString(date) : sub.nextChargeDate);
  };

  compare('name', before.name, after.name.trim());
  compare('plan', before.plan, after.plan.trim());
  compare(
    'price',
    formatMoney(before.amountMinor, before.currency),
    formatMoney(after.amountMinor, after.currency),
  );
  compare(
    'billing',
    describeBilling(before.billingCount, before.billingUnit),
    describeBilling(after.billingCount, after.billingUnit),
  );
  // The edit screen shows the upcoming charge, so compare upcoming dates, not stored anchors.
  compare('nextCharge', next(before), next(after));
  compare('startDate', formatDay(before.startDate), formatDay(after.startDate));
  const category = (s: Pick<SubscriptionInput, 'category' | 'subcategory'>) =>
    s.subcategory ? `${s.category} › ${s.subcategory}` : s.category;
  compare('category', category(before), category(after));
  compare('status', describeStatus(before), describeStatus(after));
  compare('paymentMethod', before.paymentMethod, after.paymentMethod.trim());
  compare('notes', before.notes, after.notes.trim());

  return changes.length > 0 ? { kind: 'edited', changes } : null;
}

/** A title and detail lines for one history entry. */
export function describeEvent(event: HistoryEvent): { title: string; lines: string[] } {
  switch (event.kind) {
    case 'created':
      return { title: strings.history.created, lines: [] };
    case 'archived':
      return { title: strings.history.archived, lines: [] };
    case 'unarchived':
      return { title: strings.history.unarchived, lines: [] };
    case 'planChanged':
      return {
        title: strings.history.planChanged(formatDay(event.date)),
        lines: [
          strings.history.change(
            strings.history.fields.plan,
            describePlan(event.from),
            describePlan(event.to),
          ),
        ],
      };
    case 'planScheduled':
      return {
        title: strings.history.planScheduled(formatDay(event.date)),
        lines: [
          strings.history.change(
            strings.history.fields.plan,
            describePlan(event.from),
            describePlan(event.to),
          ),
        ],
      };
    case 'scheduleCancelled':
      return { title: strings.history.scheduleCancelled(formatDay(event.date)), lines: [] };
    case 'edited':
      return {
        title: strings.history.edited,
        lines: event.changes.map((c) =>
          strings.history.change(
            strings.history.fields[c.field],
            c.from || strings.history.empty,
            c.to || strings.history.empty,
          ),
        ),
      };
  }
}
