import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';

import { markReminderDone } from '@/db/settings';
import { DONE_ACTION } from '@/lib/reminders';

/** The subscription a tapped reminder is about, or null when the notification isn't one of ours. */
export function reminderSubscriptionId(
  response: Notifications.NotificationResponse | null | undefined,
): number | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return null;
  }
  const id = response.notification.request.content.data?.subscriptionId;
  return typeof id === 'number' && Number.isInteger(id) ? id : null;
}

/** The card a tapped expiry reminder is about, or null for any other response. */
export function cardReminderMethod(
  response: Notifications.NotificationResponse | null | undefined,
): string | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return null;
  }
  const method = response.notification.request.content.data?.cardExpiry;
  return typeof method === 'string' ? method : null;
}

/** The charge whose Done button was tapped, or null for any other response. */
export function doneReminderKey(
  response: Notifications.NotificationResponse | null | undefined,
): string | null {
  if (!response || response.actionIdentifier !== DONE_ACTION) return null;
  const key = response.notification.request.content.data?.reminderKey;
  return typeof key === 'string' ? key : null;
}

/**
 * Opens the subscription a reminder is about when you tap it, and saves Done when you tap its Done
 * button, whether or not the app was running.
 */
export function useReminderTap() {
  const db = useSQLiteContext();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const done = doneReminderKey(response);
    const id = reminderSubscriptionId(response);
    const card = cardReminderMethod(response);
    if (done === null && id === null && card === null) return;
    // Forget the tap, so the same reminder isn't handled again on the next launch.
    Notifications.clearLastNotificationResponse();
    if (done !== null) {
      // Saving Done reschedules reminders without this charge and clears its notifications.
      markReminderDone(db, done).catch((error) => console.warn('Could not save Done', error));
      return;
    }
    // A card reminder opens Settings, where the card and "Move subscriptions" are.
    if (card !== null) router.navigate('/settings');
    else router.push({ pathname: '/subscription/[id]', params: { id: String(id) } });
  }, [response, db]);
}
