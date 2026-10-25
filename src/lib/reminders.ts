/** Which reminders to schedule, as pure data. Scheduling itself lives in `src/notifications/`. */
import {
  addInterval,
  paidUntil,
  statusOn,
  upcomingChargeDate,
  type Subscription,
} from '@/lib/subscription';

/** Days before a regular charge. */
export const CHARGE_REMINDER_DAYS = 3;
/** Days before a free trial turns into a paid charge. */
export const TRIAL_REMINDER_DAYS = 1;
/** Local time of day reminders fire at. */
export const REMINDER_HOUR = 9;
/** iOS keeps at most 64 pending local notifications per app; stay under it. */
export const MAX_REMINDERS = 60;

export type Reminder = {
  subscriptionId: number;
  kind: 'charge' | 'trial';
  /** When the notification fires. */
  fireAt: Date;
  /** The charge date the reminder is about. */
  chargeDate: Date;
};

function reminderTime(chargeDate: Date, daysBefore: number): Date {
  return new Date(
    chargeDate.getFullYear(),
    chargeDate.getMonth(),
    chargeDate.getDate() - daysBefore,
    REMINDER_HOUR,
  );
}

/** How many upcoming charges per subscription get a reminder, so they keep coming if the app isn't opened for a while. */
export const REMINDERS_PER_SUBSCRIPTION = 3;

/** Upcoming reminders for one subscription, soonest first. Empty if it needs none. */
export function remindersFor(
  sub: Subscription,
  now: Date,
  count = REMINDERS_PER_SUBSCRIPTION,
): Reminder[] {
  const status = statusOn(sub, now);
  if (sub.archived || (status !== 'active' && status !== 'trial')) return [];
  // No reminders for charges on or after a pause or cancel date.
  const stop = paidUntil(sub);
  const anchor = upcomingChargeDate(sub, now);
  if (!anchor) return [];

  if (status === 'trial') {
    // The stored date is when the trial ends and the first payment happens.
    const fireAt = reminderTime(anchor, TRIAL_REMINDER_DAYS);
    return fireAt > now
      ? [{ subscriptionId: sub.id, kind: 'trial', fireAt, chargeDate: anchor }]
      : [];
  }

  const reminders: Reminder[] = [];
  // Step from the anchor each time so a charge on the 31st stays on the 31st.
  for (let i = 0; reminders.length < count && i <= count; i += 1) {
    const chargeDate = addInterval(anchor, i * sub.billingCount, sub.billingUnit);
    if (stop && chargeDate >= stop) break;
    const fireAt = reminderTime(chargeDate, CHARGE_REMINDER_DAYS);
    // A charge whose reminder time has already passed is skipped.
    if (fireAt > now)
      reminders.push({ subscriptionId: sub.id, kind: 'charge', fireAt, chargeDate });
  }
  return reminders;
}

/** The soonest reminders across all subscriptions, at most `MAX_REMINDERS`. */
export function planReminders(subs: Subscription[], now: Date): Reminder[] {
  return subs
    .flatMap((sub) => remindersFor(sub, now))
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
    .slice(0, MAX_REMINDERS);
}
