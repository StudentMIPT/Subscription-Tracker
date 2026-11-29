import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { strings } from '@/i18n/en';
import { formatDate } from '@/lib/locale';
import { formatExpiry, type PaymentMethod } from '@/lib/payment-methods';
import {
  DONE_ACTION,
  MAX_REMINDERS,
  planCardReminders,
  planReminders,
  UNTIL_DONE_CATEGORY,
  type CardReminder,
  type Reminder,
  type ReminderSettings,
} from '@/lib/reminders';
import { formatMoney, type Subscription } from '@/lib/subscription';

const ANDROID_CHANNEL_ID = 'reminders';

// Show reminders as banners even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let categoryReady: Promise<unknown> | null = null;

function ensureCategory(): Promise<unknown> {
  // The Done button opens the app for a moment: with the app closed, a button that stays in the
  // background would not reach the code that saves Done.
  categoryReady ??= Notifications.setNotificationCategoryAsync(UNTIL_DONE_CATEGORY, [
    {
      identifier: DONE_ACTION,
      buttonTitle: strings.reminders.done,
      options: { opensAppToForeground: true },
    },
  ]).catch((error) => {
    categoryReady = null;
    console.warn('Could not set up the Done button', error);
  });
  return categoryReady;
}

async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: strings.reminders.channelName,
      // The enum is exported at runtime, but its compiled form hides it from the import plugin.
      // eslint-disable-next-line import/namespace
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

function content(reminder: Reminder, sub: Subscription): Notifications.NotificationContentInput {
  const amount = formatMoney(reminder.amountMinor, reminder.currency);
  const price = sub.variableAmount ? strings.payments.approx(amount) : amount;
  const date = formatDate(reminder.chargeDate, { month: 'short', day: true });
  const text = reminder.kind === 'trial' ? strings.reminders.trial : strings.reminders.charge;
  return {
    title: text.title(sub.name, reminder.daysBefore),
    body: strings.reminders.withNote(sub.reminderNote.trim(), text.body(price, date)),
    data: { subscriptionId: sub.id, reminderKey: reminder.key },
    // Repeats of one charge stack as one notification.
    threadIdentifier: reminder.key,
    ...(reminder.untilDone ? { categoryIdentifier: UNTIL_DONE_CATEGORY } : {}),
  };
}

function cardContent(reminder: CardReminder): Notifications.NotificationContentInput {
  return {
    title: strings.reminders.card.title(reminder.method, formatExpiry(reminder.expires)),
    body: strings.reminders.card.body(reminder.subscriptions),
    data: { cardExpiry: reminder.method },
  };
}

/** The reminder key a shown notification belongs to, if it is one of ours. */
function keyOf(notification: Notifications.Notification): string | null {
  const key = notification.request.content.data?.reminderKey;
  return typeof key === 'string' ? key : null;
}

/**
 * Leaves one shown notification per charge, the newest, and none for charges marked Done. iOS
 * can't remove an older repeat by itself while the app is closed, so this runs whenever it opens.
 */
export async function tidyShownReminders(done: ReadonlySet<string>): Promise<void> {
  const shown = await Notifications.getPresentedNotificationsAsync();
  const newest = new Map<string, Notifications.Notification>();
  const remove: string[] = [];
  for (const notification of shown) {
    const key = keyOf(notification);
    if (key === null) continue;
    if (done.has(key)) {
      remove.push(notification.request.identifier);
      continue;
    }
    const kept = newest.get(key);
    if (!kept) newest.set(key, notification);
    else if (notification.date > kept.date) {
      remove.push(kept.request.identifier);
      newest.set(key, notification);
    } else remove.push(notification.request.identifier);
  }
  await Promise.all(remove.map((id) => Notifications.dismissNotificationAsync(id)));
}

async function replaceAll(
  subs: Subscription[],
  methods: PaymentMethod[],
  settings: ReminderSettings,
  done: Set<string>,
) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await tidyShownReminders(done);
  const now = new Date();
  // Card reminders are few and months apart; they take their places first.
  const cards = planCardReminders(methods, subs, now, settings).slice(0, MAX_REMINDERS);
  const reminders = planReminders(subs, now, settings, done).slice(0, MAX_REMINDERS - cards.length);
  // Ask for permission only once there is something to remind about.
  if (reminders.length + cards.length === 0 || !(await ensurePermission())) return;
  for (const card of cards) {
    await Notifications.scheduleNotificationAsync({
      content: cardContent(card),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: card.fireAt,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
  }
  if (reminders.some((r) => r.untilDone)) await ensureCategory();
  const byId = new Map(subs.map((sub) => [sub.id, sub]));
  for (const reminder of reminders) {
    const sub = byId.get(reminder.subscriptionId);
    if (!sub) continue;
    await Notifications.scheduleNotificationAsync({
      content: content(reminder, sub),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.fireAt,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
  }
}

let queue: Promise<void> = Promise.resolve();

/**
 * Replaces every scheduled reminder with fresh ones, leaving out charges marked Done. Calls run
 * one after another.
 */
export function syncReminders(
  subs: Subscription[],
  methods: PaymentMethod[],
  settings: ReminderSettings,
  done: string[] = [],
): Promise<void> {
  queue = queue
    .then(() => replaceAll(subs, methods, settings, new Set(done)))
    .catch((error) => console.warn('Could not schedule reminders', error));
  return queue;
}
