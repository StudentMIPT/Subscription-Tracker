/** Which reminders to schedule, as pure data. Scheduling itself lives in `src/notifications/`. */
import {
  addInterval,
  paidUntil,
  statusOn,
  upcomingChargeDate,
  type Subscription,
} from '@/lib/subscription';

/** App-wide reminder choices from Settings. */
export type ReminderSettings = {
  enabled: boolean;
  /** Days before a regular charge. */
  chargeDays: number;
  /** Days before a free trial turns into a paid charge. */
  trialDays: number;
  /** Local hour of day reminders fire at, 0–23. */
  hour: number;
};

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  chargeDays: 3,
  trialDays: 1,
  hour: 9,
};

/** A subscription's `reminderDays` that turns its reminders off. */
export const REMINDER_OFF = -1;

/** Choices offered for days before a charge or trial end. */
export const REMINDER_DAY_OPTIONS = [0, 1, 2, 3, 7] as const;
/** Choices offered for the time of day. */
export const REMINDER_HOUR_OPTIONS = [8, 9, 12, 18, 20] as const;
/** iOS keeps at most 64 pending local notifications per app; stay under it. */
export const MAX_REMINDERS = 60;

export type Reminder = {
  subscriptionId: number;
  kind: 'charge' | 'trial';
  /** When the notification fires. */
  fireAt: Date;
  /** The charge date the reminder is about. */
  chargeDate: Date;
  /** How many days before the charge it fires. */
  daysBefore: number;
};

function reminderTime(chargeDate: Date, daysBefore: number, hour: number): Date {
  return new Date(
    chargeDate.getFullYear(),
    chargeDate.getMonth(),
    chargeDate.getDate() - daysBefore,
    hour,
  );
}

/** How many upcoming charges per subscription get a reminder, so they keep coming if the app isn't opened for a while. */
export const REMINDERS_PER_SUBSCRIPTION = 3;

/**
 * Upcoming reminders for one subscription, soonest first. Empty if it needs none. A subscription's
 * own `reminderDays` overrides the days from Settings for both charges and trials.
 */
export function remindersFor(
  sub: Subscription,
  now: Date,
  settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS,
  count = REMINDERS_PER_SUBSCRIPTION,
): Reminder[] {
  if (!settings.enabled || sub.reminderDays === REMINDER_OFF) return [];
  const status = statusOn(sub, now);
  if (sub.archived || (status !== 'active' && status !== 'trial')) return [];
  const chargeDays = sub.reminderDays ?? settings.chargeDays;
  const trialDays = sub.reminderDays ?? settings.trialDays;
  // No reminders for charges on or after a pause or cancel date.
  const stop = paidUntil(sub);
  const anchor = upcomingChargeDate(sub, now);
  if (!anchor) return [];

  if (status === 'trial') {
    // The stored date is when the trial ends and the first payment happens.
    const fireAt = reminderTime(anchor, trialDays, settings.hour);
    return fireAt > now
      ? [
          {
            subscriptionId: sub.id,
            kind: 'trial',
            fireAt,
            chargeDate: anchor,
            daysBefore: trialDays,
          },
        ]
      : [];
  }

  const reminders: Reminder[] = [];
  // Step from the anchor each time so a charge on the 31st stays on the 31st.
  for (let i = 0; reminders.length < count && i <= count; i += 1) {
    const chargeDate = addInterval(anchor, i * sub.billingCount, sub.billingUnit);
    if (stop && chargeDate >= stop) break;
    const fireAt = reminderTime(chargeDate, chargeDays, settings.hour);
    // A charge whose reminder time has already passed is skipped.
    if (fireAt > now)
      reminders.push({
        subscriptionId: sub.id,
        kind: 'charge',
        fireAt,
        chargeDate,
        daysBefore: chargeDays,
      });
  }
  return reminders;
}

/** The soonest reminders across all subscriptions, at most `MAX_REMINDERS`. */
export function planReminders(
  subs: Subscription[],
  now: Date,
  settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS,
): Reminder[] {
  return subs
    .flatMap((sub) => remindersFor(sub, now, settings))
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
    .slice(0, MAX_REMINDERS);
}
