import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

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

/** Opens the subscription a reminder is about when you tap it, whether or not the app was running. */
export function useReminderTap() {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const id = reminderSubscriptionId(response);
    if (id === null) return;
    // Forget the tap, so the same reminder doesn't open the subscription again on the next launch.
    Notifications.clearLastNotificationResponse();
    router.push({ pathname: '/subscription/[id]', params: { id: String(id) } });
  }, [response]);
}
