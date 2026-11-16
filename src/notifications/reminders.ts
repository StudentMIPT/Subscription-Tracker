import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { strings } from '@/i18n/en';
import { planReminders, type Reminder, type ReminderSettings } from '@/lib/reminders';
import { formatMoney, type Subscription } from '@/lib/subscription';
import { formatDate } from '@/lib/locale';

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
  const amount = formatMoney(sub.amountMinor, sub.currency);
  const price = sub.variableAmount ? strings.payments.approx(amount) : amount;
  const date = formatDate(reminder.chargeDate, { month: 'short', day: true });
  const text = reminder.kind === 'trial' ? strings.reminders.trial : strings.reminders.charge;
  return {
    title: text.title(sub.name, reminder.daysBefore),
    body: text.body(price, date),
    data: { subscriptionId: sub.id },
  };
}

async function replaceAll(subs: Subscription[], settings: ReminderSettings) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const reminders = planReminders(subs, new Date(), settings);
  // Ask for permission only once there is something to remind about.
  if (reminders.length === 0 || !(await ensurePermission())) return;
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

/** Replaces every scheduled reminder with fresh ones. Calls run one after another. */
export function syncReminders(subs: Subscription[], settings: ReminderSettings): Promise<void> {
  queue = queue
    .then(() => replaceAll(subs, settings))
    .catch((error) => console.warn('Could not schedule reminders', error));
  return queue;
}
