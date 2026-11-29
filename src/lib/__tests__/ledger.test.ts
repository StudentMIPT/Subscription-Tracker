import { buildLedger, chargeDates, dueWithinMinor, subscriptionCharges } from '@/lib/ledger';
import type { Payment } from '@/lib/payments';
import { toDateString, type PastPlan, type Subscription } from '@/lib/subscription';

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
    amountMinor: 1000,
    currency: 'EUR',
    billingCount: 1,
    billingUnit: 'month',
    nextChargeDate: '2026-01-15',
    startDate: '2026-01-15',
    category: 'Video',
    subcategory: '',
    paymentMethod: 'Visa',
    status: 'active',
    statusSince: '',
    planSince: '',
    notes: '',
    archived: false,
    ...overrides,
  };
}

const today = new Date(2026, 9, 16); // 16 Oct 2026
const endOfMonth = new Date(2026, 10, 1);
const dates = (list: { date: string }[]) => list.map((c) => c.date);

describe('chargeDates', () => {
  it('follows the schedule in both directions and keeps the 31st', () => {
    const got = chargeDates(
      { nextChargeDate: '2026-03-31', billingCount: 1, billingUnit: 'month' },
      new Date(2026, 0, 1),
      new Date(2026, 5, 1),
    );
    expect(got.map(toDateString)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
    ]);
  });

  it('handles a daily plan that started long ago', () => {
    const got = chargeDates(
      { nextChargeDate: '2020-01-01', billingCount: 1, billingUnit: 'day' },
      new Date(2026, 0, 1),
      new Date(2026, 0, 4),
    );
    expect(got.map(toDateString)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
  });
});

describe('subscriptionCharges', () => {
  it('lists monthly charges from the start date to the end of the month', () => {
    const got = subscriptionCharges(
      { subscription: sub({}), pastPlans: [], payments: [] },
      today,
      endOfMonth,
    );
    expect(got).toHaveLength(10);
    expect(got[0]).toMatchObject({ date: '2026-01-15', amountMinor: 1000, currency: 'EUR' });
    expect(got[9].date).toBe('2026-10-15');
  });

  it('uses past plans over their own dates and the current plan after', () => {
    const past: PastPlan = {
      plan: 'Basic',
      amountMinor: 500,
      currency: 'EUR',
      paymentMethod: 'Old card',
      billingCount: 1,
      billingUnit: 'month',
      nextChargeDate: '2026-01-15',
      startsOn: '',
      endsOn: '2026-04-01',
    };
    const got = subscriptionCharges(
      {
        subscription: sub({ planSince: '2026-04-01', nextChargeDate: '2026-04-01' }),
        pastPlans: [past],
        payments: [],
      },
      today,
      new Date(2026, 5, 1),
    );
    expect(got.map((c) => [c.date, c.amountMinor, c.paymentMethod])).toEqual([
      ['2026-01-15', 500, 'Old card'],
      ['2026-02-15', 500, 'Old card'],
      ['2026-03-15', 500, 'Old card'],
      ['2026-04-01', 1000, 'Visa'],
      ['2026-05-01', 1000, 'Visa'],
    ]);
  });

  it('stops at a cancel date', () => {
    const got = subscriptionCharges(
      {
        subscription: sub({ status: 'cancelled', statusSince: '2026-03-20' }),
        pastPlans: [],
        payments: [],
      },
      today,
      endOfMonth,
    );
    expect(dates(got)).toEqual(['2026-01-15', '2026-02-15', '2026-03-15']);
  });

  it('keeps past charges of archived subscriptions but none ahead', () => {
    const got = subscriptionCharges(
      {
        subscription: sub({
          archived: true,
          nextChargeDate: '2026-01-20',
          startDate: '2026-09-20',
        }),
        pastPlans: [],
        payments: [],
      },
      today,
      endOfMonth,
    );
    expect(dates(got)).toEqual(['2026-09-20']);
  });

  it('counts logged bills up to today and the estimate after', () => {
    const payments: Payment[] = [
      { id: 1, subscriptionId: 1, paidOn: '2026-09-10', amountMinor: 4200, currency: 'EUR' },
      { id: 2, subscriptionId: 1, paidOn: '2026-10-10', amountMinor: 3900, currency: 'EUR' },
    ];
    const got = subscriptionCharges(
      {
        subscription: sub({
          variableAmount: true,
          amountMinor: 4000,
          nextChargeDate: '2026-01-25',
        }),
        pastPlans: [],
        payments,
      },
      today,
      endOfMonth,
    );
    expect(got.map((c) => [c.date, c.amountMinor, c.logged])).toEqual([
      ['2026-09-10', 4200, true],
      ['2026-10-10', 3900, true],
      ['2026-10-25', 4000, false],
    ]);
  });

  it('starts at the first known charge without a start date', () => {
    const got = subscriptionCharges(
      {
        subscription: sub({ startDate: '', nextChargeDate: '2026-09-01' }),
        pastPlans: [],
        payments: [],
      },
      today,
      endOfMonth,
    );
    expect(dates(got)).toEqual(['2026-09-01', '2026-10-01']);
  });
});

describe('buildLedger', () => {
  it('merges subscriptions in date order', () => {
    const got = buildLedger(
      [
        {
          subscription: sub({ id: 1, startDate: '2026-10-15', nextChargeDate: '2026-10-15' }),
          pastPlans: [],
          payments: [],
        },
        {
          subscription: sub({ id: 2, startDate: '2026-10-03', nextChargeDate: '2026-10-03' }),
          pastPlans: [],
          payments: [],
        },
      ],
      today,
      endOfMonth,
    );
    expect(got.map((c) => [c.date, c.subscriptionId])).toEqual([
      ['2026-10-03', 2],
      ['2026-10-15', 1],
    ]);
  });
});

describe('dueWithinMinor', () => {
  const today = new Date(2026, 10, 15);

  it('adds up charges from today up to the last day of the window', () => {
    const subs = [
      sub({ id: 1, amountMinor: 1000, nextChargeDate: '2026-11-15' }),
      sub({ id: 2, amountMinor: 500, nextChargeDate: '2026-11-21' }),
      sub({ id: 3, amountMinor: 300, nextChargeDate: '2026-11-22' }),
    ];
    expect(dueWithinMinor(subs, today, 7)).toBe(1500);
    // The monthly ones come round again on Dec 15 and after; only the first is inside 30 days.
    expect(dueWithinMinor(subs, today, 30)).toBe(1800);
    expect(dueWithinMinor(subs, today, 31)).toBe(2800);
  });

  it('counts every charge of a weekly plan', () => {
    const weekly = sub({ amountMinor: 200, billingUnit: 'week', nextChargeDate: '2026-11-16' });
    // Nov 16, 23, 30, Dec 7 and 14.
    expect(dueWithinMinor([weekly], today, 30)).toBe(1000);
    expect(dueWithinMinor([weekly], today, 7)).toBe(200);
  });

  it('leaves out archived, paused and cancelled subscriptions', () => {
    const subs = [
      sub({ id: 1, nextChargeDate: '2026-11-16', archived: true }),
      sub({ id: 2, nextChargeDate: '2026-11-16', status: 'paused', statusSince: '2026-11-01' }),
      sub({ id: 3, nextChargeDate: '2026-11-16', status: 'cancelled', statusSince: '2026-11-10' }),
    ];
    expect(dueWithinMinor(subs, today, 30)).toBe(0);
  });

  it('still counts a charge before a cancel date that is ahead', () => {
    const leaving = sub({
      amountMinor: 700,
      nextChargeDate: '2026-11-16',
      status: 'cancelled',
      statusSince: '2026-11-20',
    });
    expect(dueWithinMinor([leaving], today, 30)).toBe(700);
  });
});

describe('scheduled plan change', () => {
  it('charges the current plan until the change and the new plan from its date', () => {
    const charges = subscriptionCharges(
      {
        subscription: sub({
          nextChargeDate: '2026-10-15',
          startDate: '2026-09-15',
          scheduledPlan: {
            plan: 'Premium',
            amountMinor: 1500,
            currency: 'EUR',
            billingCount: 1,
            billingUnit: 'month',
            paymentMethod: 'Mastercard',
            startsOn: '2026-12-01',
          },
        }),
        pastPlans: [],
        payments: [],
      },
      today,
      new Date(2027, 1, 1),
    );
    expect(charges.map((c) => [c.date, c.amountMinor, c.paymentMethod])).toEqual([
      ['2026-09-15', 1000, 'Visa'],
      ['2026-10-15', 1000, 'Visa'],
      ['2026-11-15', 1000, 'Visa'],
      ['2026-12-01', 1500, 'Mastercard'],
      ['2027-01-01', 1500, 'Mastercard'],
    ]);
  });
});
