/** Which reminders to schedule, as pure data. Scheduling itself lives in `src/notifications/`. */
import { expiryReminderTime, type PaymentMethod } from '@/lib/payment-methods';
import {
  addInterval,
  afterScheduledPlan,
  daysBetween,
  paidUntil,
  parseDateString,
  statusOn,
  toDateString,
  upcomingChargeDate,
  type Subscription,
} from '@/lib/subscription';

/**
 * `once`: one notification at each reminder time. `untilDone`: from the first reminder time the
 * notification comes again every few hours until you tap Done or the day of the charge is over.
 */
export type ReminderStyle = 'once' | 'untilDone';

export const REMINDER_STYLES: ReminderStyle[] = ['once', 'untilDone'];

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
  /** Once, or again and again until Done. A subscription can choose for itself. */
  style: ReminderStyle;
  /** For `untilDone`: hours between repeats. */
  repeatHours: number;
};

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  chargeDays: 3,
  extraChargeDays: [],
  trialDays: 1,
  hour: 9,
  minute: 0,
  style: 'once',
  repeatHours: 8,
};

/** A subscription's `reminderDays` that turns its reminders off. */
export const REMINDER_OFF = -1;

/** The most days before a charge a reminder can be set to. */
export const MAX_REMINDER_DAYS = 365;
/** How many more reminders a charge can have besides the first. */
export const MAX_EXTRA_REMINDERS = 2;
/** The range of hours between repeats of a reminder that waits for Done. */
export const MIN_REPEAT_HOURS = 1;
export const MAX_REPEAT_HOURS = 24;
/**
 * The most notifications scheduled for one charge that waits for Done. The app tops them up each
 * time it is opened, so a long run of repeats doesn't crowd out other subscriptions.
 */
export const MAX_REPEATS_PER_CHARGE = 12;
/** iOS keeps at most 64 pending local notifications per app; stay under it. */
export const MAX_REMINDERS = 60;

const HOUR = 3_600_000;

/** The notification category with a Done button, for reminders that wait for Done. */
export const UNTIL_DONE_CATEGORY = 'reminderUntilDone';
/** The Done button's action. */
export const DONE_ACTION = 'done';

export type Reminder = {
  subscriptionId: number;
  kind: 'charge' | 'trial';
  /** When the notification fires. */
  fireAt: Date;
  /** The charge date the reminder is about. */
  chargeDate: Date;
  /** How many days before the charge it fires. */
  daysBefore: number;
  /** Comes again until Done; shows a Done button. */
  untilDone: boolean;
  /** Names the charge: notifications with the same key stack as one, and Done is saved by it. */
  key: string;
  /** What the charge costs: the current plan's price, or a scheduled plan's from its date. */
  amountMinor: number;
  currency: string;
};

/** A charge whose reminder is waiting for Done. */
export type OpenReminder = {
  subscriptionId: number;
  kind: 'charge' | 'trial';
  chargeDate: Date;
  key: string;
};

/** The key a reminder for this charge is saved and grouped by, like "12:2026-11-30". */
export function reminderKey(subscriptionId: number, chargeDate: Date): string {
  return `${subscriptionId}:${toDateString(chargeDate)}`;
}

/** The charge date in a reminder key, `YYYY-MM-DD`. */
export function keyDate(key: string): string {
  return key.slice(key.indexOf(':') + 1);
}

/** Keys still worth keeping: their charge day hasn't passed. Old ones are dropped. */
export function pruneDone(done: string[], today: Date): string[] {
  const todayKey = toDateString(today);
  return done.filter((key) => keyDate(key) >= todayKey);
}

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

/** The subscription's own style, or the one from Settings. */
export function reminderStyleFor(sub: Subscription, settings: ReminderSettings): ReminderStyle {
  return sub.reminderStyle ?? settings.style ?? 'once';
}

function repeatHours(settings: ReminderSettings): number {
  const hours = Math.round(settings.repeatHours ?? DEFAULT_REMINDER_SETTINGS.repeatHours);
  return Math.min(MAX_REPEAT_HOURS, Math.max(MIN_REPEAT_HOURS, hours));
}

/**
 * Every time a reminder for one charge fires, in order, past ones included. `once` fires at each
 * reminder day; `untilDone` also fires every `repeatHours` from the first one to the end of the
 * charge day. Times closer than an hour to the one before are dropped, so nothing arrives twice.
 */
function fireTimes(
  chargeDate: Date,
  days: number[],
  settings: ReminderSettings,
  untilDone: boolean,
): Date[] {
  const times = days.map((d) => reminderTime(chargeDate, d, settings.hour, settings.minute));
  if (untilDone && times.length > 0) {
    const first = Math.min(...times.map((t) => t.getTime()));
    const end = new Date(
      chargeDate.getFullYear(),
      chargeDate.getMonth(),
      chargeDate.getDate() + 1,
    ).getTime();
    const step = repeatHours(settings) * HOUR;
    for (let t = first + step; t < end; t += step) times.push(new Date(t));
  }
  times.sort((a, b) => a.getTime() - b.getTime());
  const kept: Date[] = [];
  for (const time of times) {
    const last = kept[kept.length - 1];
    if (!last || time.getTime() - last.getTime() >= HOUR) kept.push(time);
  }
  return kept;
}

type Charge = {
  kind: 'charge' | 'trial';
  chargeDate: Date;
  days: number[];
  amountMinor: number;
  currency: string;
};

/** The upcoming charges a subscription reminds about, or none, as of `now`. */
function chargesFor(
  sub: Subscription,
  now: Date,
  settings: ReminderSettings,
  count: number,
): Charge[] {
  if (!settings.enabled || sub.reminderDays === REMINDER_OFF) return [];
  const status = statusOn(sub, now);
  if (sub.archived || (status !== 'active' && status !== 'trial')) return [];
  const own = sub.reminderDays;
  // No reminders for charges on or after a pause or cancel date.
  const stop = paidUntil(sub);
  const anchor = upcomingChargeDate(sub, now);
  if (!anchor) return [];

  const price = { amountMinor: sub.amountMinor, currency: sub.currency };
  if (status === 'trial') {
    // The stored date is when the trial ends and the first payment happens.
    return [{ kind: 'trial', chargeDate: anchor, days: [own ?? settings.trialDays], ...price }];
  }
  const days = own == null ? chargeReminderDays(settings) : [own];
  // From a scheduled plan's date on, charges follow that plan's dates and price.
  const scheduled = afterScheduledPlan(sub);
  const switchOn = scheduled ? parseDateString(scheduled.replaced.endsOn) : null;
  const charges: Charge[] = [];
  // Step from the anchor each time so a charge on the 31st stays on the 31st.
  for (let i = 0; i <= count; i += 1) {
    const chargeDate = addInterval(anchor, i * sub.billingCount, sub.billingUnit);
    if ((stop && chargeDate >= stop) || (switchOn && chargeDate >= switchOn)) break;
    charges.push({ kind: 'charge', chargeDate, days, ...price });
  }
  if (scheduled && switchOn) {
    const next = scheduled.subscription;
    const first = upcomingChargeDate(next, switchOn > now ? switchOn : now);
    for (let i = 0; first && charges.length <= count; i += 1) {
      const chargeDate = addInterval(first, i * next.billingCount, next.billingUnit);
      if (stop && chargeDate >= stop) break;
      charges.push({
        kind: 'charge',
        chargeDate,
        days,
        amountMinor: next.amountMinor,
        currency: next.currency,
      });
    }
  }
  return charges;
}

/**
 * Upcoming reminders for one subscription, soonest first. Empty if it needs none. A subscription's
 * own `reminderDays` overrides the days from Settings for both charges and trials, with one
 * reminder per charge; otherwise each charge gets a reminder for every day in Settings. Charges
 * whose key is in `done` get no more reminders.
 */
export function remindersFor(
  sub: Subscription,
  now: Date,
  settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS,
  count = REMINDERS_PER_SUBSCRIPTION,
  done: ReadonlySet<string> = new Set(),
): Reminder[] {
  const untilDone = reminderStyleFor(sub, settings) === 'untilDone';
  const reminders: Reminder[] = [];
  let charges = 0;
  for (const charge of chargesFor(sub, now, settings, count)) {
    if (charges >= (charge.kind === 'trial' ? 1 : count)) break;
    const key = reminderKey(sub.id, charge.chargeDate);
    if (done.has(key)) continue;
    // Reminder times that have already passed are skipped.
    const upcoming = fireTimes(charge.chargeDate, charge.days, settings, untilDone)
      .filter((fireAt) => fireAt > now)
      .slice(0, untilDone ? MAX_REPEATS_PER_CHARGE : undefined);
    if (upcoming.length === 0) continue;
    charges += 1;
    for (const fireAt of upcoming)
      reminders.push({
        subscriptionId: sub.id,
        kind: charge.kind,
        fireAt,
        chargeDate: charge.chargeDate,
        daysBefore: Math.max(0, daysBetween(fireAt, charge.chargeDate)),
        untilDone,
        key,
        amountMinor: charge.amountMinor,
        currency: charge.currency,
      });
  }
  return reminders;
}

/** The soonest reminders across all subscriptions, at most `MAX_REMINDERS`. */
export function planReminders(
  subs: Subscription[],
  now: Date,
  settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS,
  done: ReadonlySet<string> = new Set(),
): Reminder[] {
  return subs
    .flatMap((sub) => remindersFor(sub, now, settings, REMINDERS_PER_SUBSCRIPTION, done))
    .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
    .slice(0, MAX_REMINDERS);
}

/**
 * Charges whose reminder waits for Done: the first reminder has fired, the charge day isn't over
 * and Done hasn't been tapped. Soonest charge first.
 */
export function openReminders(
  subs: Subscription[],
  now: Date,
  settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS,
  done: ReadonlySet<string> = new Set(),
): OpenReminder[] {
  const open: OpenReminder[] = [];
  for (const sub of subs) {
    if (reminderStyleFor(sub, settings) !== 'untilDone') continue;
    for (const charge of chargesFor(sub, now, settings, 1)) {
      const key = reminderKey(sub.id, charge.chargeDate);
      if (done.has(key)) continue;
      const [first] = fireTimes(charge.chargeDate, charge.days, settings, false);
      if (first && first <= now) {
        open.push({
          subscriptionId: sub.id,
          kind: charge.kind,
          chargeDate: charge.chargeDate,
          key,
        });
      }
    }
  }
  return open.sort((a, b) => a.chargeDate.getTime() - b.chargeDate.getTime());
}

/** A card that expires soon, with the subscriptions that still pay with it. */
export type CardReminder = {
  method: string;
  /** The card's expiry month, `YYYY-MM`. */
  expires: string;
  fireAt: Date;
  /** Names of the subscriptions on the card, A to Z. */
  subscriptions: string[];
};

/**
 * One reminder per active card with an expiry date and subscriptions still paid with it, at the
 * reminder time on the 1st of its expiry month. None once that time has passed, or with
 * reminders off.
 */
export function planCardReminders(
  methods: PaymentMethod[],
  subs: Subscription[],
  now: Date,
  settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS,
): CardReminder[] {
  if (!settings.enabled) return [];
  const reminders: CardReminder[] = [];
  for (const method of methods) {
    if (!method.active || method.type !== 'card' || !method.expires) continue;
    const fireAt = expiryReminderTime(method.expires, settings.hour, settings.minute);
    if (!fireAt || fireAt <= now) continue;
    const names = subs
      .filter((sub) => {
        if (sub.archived || sub.paymentMethod !== method.name) return false;
        const status = statusOn(sub, fireAt);
        return status === 'active' || status === 'trial';
      })
      .map((sub) => sub.name)
      .sort((a, b) => a.localeCompare(b));
    if (names.length > 0)
      reminders.push({
        method: method.name,
        expires: method.expires,
        fireAt,
        subscriptions: names,
      });
  }
  return reminders.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}
