import {
  DEFAULT_REMINDER_SETTINGS,
  MAX_REMINDERS,
  REMINDER_OFF,
  planReminders,
  remindersFor,
} from '@/lib/reminders';
import type { Subscription } from '@/lib/subscription';

function sub(overrides: Partial<Subscription>): Subscription {
  return {
    id: 1,
    name: 'Netflix',
    plan: '',
    icon: '',
    reminderDays: null,
    variableAmount: false,
    amountMinor: 1299,
    currency: 'USD',
    billingCount: 1,
    billingUnit: 'month',
    nextChargeDate: '2026-10-20',
    startDate: '',
    category: 'Video',
    subcategory: '',
    paymentMethod: '',
    status: 'active',
    statusSince: '',
    planSince: '',
    notes: '',
    archived: false,
    ...overrides,
  };
}

const now = new Date(2026, 9, 16, 12, 0); // Oct 16, 2026, noon

describe('remindersFor', () => {
  it('reminds 3 days before the next few charges at 9:00', () => {
    const reminders = remindersFor(sub({}), now);
    expect(reminders.map((r) => r.fireAt)).toEqual([
      new Date(2026, 9, 17, 9),
      new Date(2026, 10, 17, 9),
      new Date(2026, 11, 17, 9),
    ]);
    expect(reminders[0]).toMatchObject({ kind: 'charge', chargeDate: new Date(2026, 9, 20) });
  });

  it('skips a charge whose reminder time has passed', () => {
    const reminders = remindersFor(sub({ nextChargeDate: '2026-10-18' }), now);
    expect(reminders[0].chargeDate).toEqual(new Date(2026, 10, 18));
    expect(reminders).toHaveLength(3);
  });

  it('reminds once, a day before a trial ends', () => {
    const reminders = remindersFor(sub({ status: 'trial', nextChargeDate: '2026-10-25' }), now);
    expect(reminders).toEqual([
      {
        subscriptionId: 1,
        kind: 'trial',
        fireAt: new Date(2026, 9, 24, 9),
        chargeDate: new Date(2026, 9, 25),
        daysBefore: 1,
      },
    ]);
  });

  it('does not remind about a trial ending too soon to warn', () => {
    expect(remindersFor(sub({ status: 'trial', nextChargeDate: '2026-10-17' }), now)).toEqual([]);
  });

  it('ignores paused, cancelled and archived subscriptions', () => {
    expect(remindersFor(sub({ status: 'paused' }), now)).toEqual([]);
    expect(remindersFor(sub({ status: 'cancelled' }), now)).toEqual([]);
    expect(remindersFor(sub({ archived: true }), now)).toEqual([]);
  });
});

describe('reminder settings', () => {
  it('uses the days and time from Settings', () => {
    const settings = { ...DEFAULT_REMINDER_SETTINGS, chargeDays: 7, hour: 20, minute: 45 };
    const [first] = remindersFor(sub({ nextChargeDate: '2026-11-18' }), now, settings);
    expect(first.fireAt).toEqual(new Date(2026, 10, 11, 20, 45));
    expect(first.daysBefore).toBe(7);
  });

  it('accepts any number of days', () => {
    const settings = { ...DEFAULT_REMINDER_SETTINGS, chargeDays: 10 };
    const [first] = remindersFor(sub({ nextChargeDate: '2026-11-25' }), now, settings);
    expect(first.fireAt).toEqual(new Date(2026, 10, 15, 9));
  });

  it('lets a subscription override the days or turn its reminders off', () => {
    const [first] = remindersFor(sub({ nextChargeDate: '2026-11-18', reminderDays: 0 }), now);
    expect(first.fireAt).toEqual(new Date(2026, 10, 18, 9));
    expect(remindersFor(sub({ reminderDays: REMINDER_OFF }), now)).toEqual([]);
  });

  it('gives each charge a reminder for every day set in Settings', () => {
    const settings = { ...DEFAULT_REMINDER_SETTINGS, chargeDays: 1, extraChargeDays: [7, 1] };
    const reminders = remindersFor(sub({ nextChargeDate: '2026-11-18' }), now, settings);
    expect(reminders.map((r) => [r.chargeDate.getDate(), r.daysBefore])).toEqual([
      [18, 7],
      [18, 1],
      [18, 7],
      [18, 1],
      [18, 7],
      [18, 1],
    ]);
    expect(reminders[0].fireAt).toEqual(new Date(2026, 10, 11, 9));
    expect(reminders[1].fireAt).toEqual(new Date(2026, 10, 17, 9));
  });

  it('keeps the later reminder of a charge whose earlier one has passed', () => {
    const settings = { ...DEFAULT_REMINDER_SETTINGS, chargeDays: 1, extraChargeDays: [7] };
    const [first, second] = remindersFor(sub({ nextChargeDate: '2026-10-20' }), now, settings);
    expect(first).toMatchObject({ daysBefore: 1, fireAt: new Date(2026, 9, 19, 9) });
    expect(second).toMatchObject({ daysBefore: 7, fireAt: new Date(2026, 10, 13, 9) });
  });

  it('gives one reminder to a subscription with its own days', () => {
    const settings = { ...DEFAULT_REMINDER_SETTINGS, extraChargeDays: [7] };
    const reminders = remindersFor(
      sub({ nextChargeDate: '2026-11-18', reminderDays: 2 }),
      now,
      settings,
    );
    expect(reminders.map((r) => r.daysBefore)).toEqual([2, 2, 2]);
  });

  it('schedules nothing when reminders are off in Settings', () => {
    const settings = { ...DEFAULT_REMINDER_SETTINGS, enabled: false };
    expect(remindersFor(sub({}), now, settings)).toEqual([]);
  });
});

describe('planReminders', () => {
  it('sorts by time and stays under the iOS limit', () => {
    const subs = Array.from({ length: 30 }, (_, i) =>
      sub({ id: i + 1, nextChargeDate: `2026-11-${String(i + 1).padStart(2, '0')}` }),
    );
    const plan = planReminders(subs, now);
    expect(plan).toHaveLength(MAX_REMINDERS);
    const times = plan.map((r) => r.fireAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
