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
  /** More reminders before the same charge, in days before it, like 7 next to `chargeDays` 1. */
  extraChargeDays: number[];
  /** Days before a free trial turns into a paid charge. */
  trialDays: number;
  /** Local hour of day reminders fire at, 0–23. */
  hour: number;
  /** Minute of that hour, 0–59. */
  minute: number;
};

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  chargeDays: 3,
  extraChargeDays: [],
  trialDays: 1,
  hour: 9,
  minute: 0,
};

/** A subscription's `reminderDays` that turns its reminders off. */
export const REMINDER_OFF = -1;

/** The most days before a charge a reminder can be set to. */
export const MAX_REMINDER_DAYS = 365;
/** How many more reminders a charge can have besides the first. */
export const MAX_EXTRA_REMINDERS = 2;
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

function reminderTime(chargeDate: Date, daysBefore: number, hour: number, minute: number): Date {
  return new Date(
    chargeDate.getFullYear(),
    chargeDate.getMonth(),
    chargeDate.getDate() - daysBefore,
    hour,
    minute,
  );
}

/** How many upcoming charges per subscription get a reminder, so they keep coming if the app isn't opened for a while. */
export const REMINDERS_PER_SUBSCRIPTION = 3;

/** The days before a charge that reminders fire, from the most days before to the fewest. */
export function chargeReminderDays(settings: ReminderSettings): number[] {
  const all = [settings.chargeDays, ...(settings.extraChargeDays ?? [])];
  return [...new Set(all)].sort((a, b) => b - a);
}

/**
 * Upcoming reminders for one subscription, soonest first. Empty if it needs none. A subscription's
 * own `reminderDays` overrides the days from Settings for both charges and trials, with one
 * reminder per charge; otherwise each charge gets a reminder for every day in Settings.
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
  const chargeDays = sub.reminderDays == null ? chargeReminderDays(settings) : [sub.reminderDays];
  const trialDays = sub.reminderDays ?? settings.trialDays;
  // No reminders for charges on or after a pause or cancel date.
  const stop = paidUntil(sub);
  const anchor = upcomingChargeDate(sub, now);
  if (!anchor) return [];

  if (status === 'trial') {
    // The stored date is when the trial ends and the first payment happens.
    const fireAt = reminderTime(anchor, trialDays, settings.hour, settings.minute);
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
  let charges = 0;
  // Step from the anchor each time so a charge on the 31st stays on the 31st.
  for (let i = 0; charges < count && i <= count; i += 1) {
    const chargeDate = addInterval(anchor, i * sub.billingCount, sub.billingUnit);
    if (stop && chargeDate >= stop) break;
    // Reminder times that have already passed are skipped.
    const upcoming = chargeDays
      .map((daysBefore) => ({
        daysBefore,
        fireAt: reminderTime(chargeDate, daysBefore, settings.hour, settings.minute),
      }))
      .filter(({ fireAt }) => fireAt > now);
    if (upcoming.length === 0) continue;
    charges += 1;
    for (const { daysBefore, fireAt } of upcoming)
      reminders.push({ subscriptionId: sub.id, kind: 'charge', fireAt, chargeDate, daysBefore });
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
