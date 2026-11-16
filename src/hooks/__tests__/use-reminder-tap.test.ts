import type { NotificationResponse } from 'expo-notifications';

import { reminderSubscriptionId } from '@/hooks/use-reminder-tap';

jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'default',
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

function response(data: Record<string, unknown> | undefined, action = 'default') {
  return {
    actionIdentifier: action,
    notification: { request: { content: { data } } },
  } as unknown as NotificationResponse;
}

describe('reminderSubscriptionId', () => {
  it('reads the subscription a reminder is about', () => {
    expect(reminderSubscriptionId(response({ subscriptionId: 12 }))).toBe(12);
  });

  it('ignores notifications that are not a tapped reminder', () => {
    expect(reminderSubscriptionId(null)).toBeNull();
    expect(reminderSubscriptionId(undefined)).toBeNull();
    expect(reminderSubscriptionId(response(undefined))).toBeNull();
    expect(reminderSubscriptionId(response({ subscriptionId: '12' }))).toBeNull();
    expect(reminderSubscriptionId(response({ subscriptionId: 12 }, 'dismiss'))).toBeNull();
  });
});
