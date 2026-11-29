import {
  DEFAULT_REMINDER_SETTINGS,
  MAX_REMINDERS,
  MAX_REPEATS_PER_CHARGE,
  openReminders,
  planCardReminders,
  pruneDone,
  REMINDER_OFF,
  planReminders,
  remindersFor,
} from '@/lib/reminders';
import type { PaymentMethod } from '@/lib/payment-methods';
import type { Subscription } from '@/lib/subscription';

function sub(overrides: Partial<Subscription>): Subscription {
  return {
    id: 1,
    name: 'Netflix',
    plan: '',
    icon: '',
    reminderDays: null,
    reminderStyle: null,
    reminderNote: '',
    scheduledPlan: null,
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
        untilDone: false,
        key: '1:2026-10-25',
        amountMinor: 1299,
        currency: 'USD',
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

describe('reminders that wait for Done', () => {
  const untilDone = { ...DEFAULT_REMINDER_SETTINGS, style: 'untilDone' as const, chargeDays: 1 };
  const hours = (list: { fireAt: Date }[]) =>
    list.map((r) => `${r.fireAt.getDate()} ${r.fireAt.getHours()}:00`);

  it('repeats every 8 hours from the first reminder to the end of the charge day', () => {
    const reminders = remindersFor(sub({ nextChargeDate: '2026-10-20' }), now, untilDone, 1);
    expect(hours(reminders)).toEqual(['19 9:00', '19 17:00', '20 1:00', '20 9:00', '20 17:00']);
    expect(reminders.every((r) => r.untilDone && r.key === '1:2026-10-20')).toBe(true);
    expect(reminders.map((r) => r.daysBefore)).toEqual([1, 1, 0, 0, 0]);
  });

  it('keeps repeating after the first reminder has passed', () => {
    const later = new Date(2026, 9, 19, 12, 0);
    const reminders = remindersFor(sub({ nextChargeDate: '2026-10-20' }), later, untilDone, 1);
    expect(hours(reminders)).toEqual(['19 17:00', '20 1:00', '20 9:00', '20 17:00']);
  });

  it('follows the hours set in Settings', () => {
    const settings = { ...untilDone, repeatHours: 12 };
    const reminders = remindersFor(sub({ nextChargeDate: '2026-10-20' }), now, settings, 1);
    expect(hours(reminders)).toEqual(['19 9:00', '19 21:00', '20 9:00', '20 21:00']);
  });

  it('stops once the charge is marked Done, but not the next charge', () => {
    const done = new Set(['1:2026-10-20']);
    const reminders = remindersFor(sub({ nextChargeDate: '2026-10-20' }), now, untilDone, 2, done);
    const keys = new Set(reminders.map((r) => r.key));
    expect(keys.has('1:2026-10-20')).toBe(false);
    expect(keys.has('1:2026-11-20')).toBe(true);
  });

  it('caps the repeats scheduled for one charge', () => {
    const settings = { ...untilDone, chargeDays: 30 };
    const reminders = remindersFor(sub({ nextChargeDate: '2026-11-20' }), now, settings, 1);
    expect(reminders).toHaveLength(MAX_REPEATS_PER_CHARGE);
  });

  it('lets a subscription choose its own style over Settings', () => {
    const once = remindersFor(
      sub({ nextChargeDate: '2026-10-20', reminderStyle: 'once' }),
      now,
      untilDone,
      1,
    );
    expect(once).toHaveLength(1);
    const repeat = remindersFor(
      sub({ nextChargeDate: '2026-10-20', reminderStyle: 'untilDone' }),
      now,
      { ...DEFAULT_REMINDER_SETTINGS, chargeDays: 1 },
      1,
    );
    expect(repeat.length).toBeGreaterThan(1);
  });

  it('lists charges whose reminder has started and is not Done', () => {
    const subs = [
      sub({ id: 1, nextChargeDate: '2026-10-17' }),
      sub({ id: 2, nextChargeDate: '2026-10-25' }),
      sub({ id: 3, nextChargeDate: '2026-10-17', reminderStyle: 'once' }),
    ];
    const open = openReminders(subs, now, untilDone);
    expect(open.map((r) => r.key)).toEqual(['1:2026-10-17']);
    expect(openReminders(subs, now, untilDone, new Set(['1:2026-10-17']))).toEqual([]);
    expect(openReminders(subs, now, DEFAULT_REMINDER_SETTINGS)).toEqual([]);
  });

  it('forgets Done for charge days that have passed', () => {
    expect(pruneDone(['1:2026-10-15', '2:2026-10-16', '3:2026-11-01'], now)).toEqual([
      '2:2026-10-16',
      '3:2026-11-01',
    ]);
  });
});

describe('scheduled plan change', () => {
  it('reminds of charges after the change with its dates and price', () => {
    const reminders = remindersFor(
      sub({
        scheduledPlan: {
          plan: 'Premium',
          amountMinor: 2299,
          currency: 'USD',
          billingCount: 1,
          billingUnit: 'month',
          paymentMethod: '',
          startsOn: '2026-11-05',
        },
      }),
      now,
    );
    expect(reminders.map((r) => [r.chargeDate, r.amountMinor])).toEqual([
      [new Date(2026, 9, 20), 1299],
      [new Date(2026, 10, 5), 2299],
      [new Date(2026, 11, 5), 2299],
    ]);
  });
});

describe('planCardReminders', () => {
  const card: PaymentMethod = {
    id: 1,
    name: 'Visa',
    type: 'card',
    bank: '',
    country: '',
    last4: '4242',
    expires: '2026-12',
    active: true,
  };

  it('reminds on the 1st of the expiry month, listing what still pays with the card', () => {
    const reminders = planCardReminders(
      [card, { ...card, id: 2, name: 'Old', expires: '2026-10' }],
      [
        sub({ id: 1, name: 'Spotify', paymentMethod: 'Visa' }),
        sub({ id: 2, name: 'Netflix', paymentMethod: 'Visa' }),
        sub({ id: 3, name: 'Gone', paymentMethod: 'Visa', archived: true }),
        sub({ id: 4, name: 'Old one', paymentMethod: 'Old' }),
      ],
      now,
    );
    expect(reminders).toEqual([
      {
        method: 'Visa',
        expires: '2026-12',
        fireAt: new Date(2026, 11, 1, 9, 0),
        subscriptions: ['Netflix', 'Spotify'],
      },
    ]);
  });

  it('stays quiet for a card nothing pays with, or with reminders off', () => {
    expect(planCardReminders([card], [sub({ paymentMethod: 'Other' })], now)).toEqual([]);
    expect(
      planCardReminders([card], [sub({ paymentMethod: 'Visa' })], now, {
        ...DEFAULT_REMINDER_SETTINGS,
        enabled: false,
      }),
    ).toEqual([]);
  });
});
