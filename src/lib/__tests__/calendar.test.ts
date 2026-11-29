import {
  calendarMonth,
  compactAmount,
  convertMinor,
  monthStart,
  weekdayOrder,
} from '@/lib/calendar';
import type { LedgerInput } from '@/lib/ledger';
import type { Payment } from '@/lib/payments';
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
    amountMinor: 1000,
    currency: 'USD',
    billingCount: 1,
    billingUnit: 'month',
    nextChargeDate: '2026-11-20',
    startDate: '2026-01-20',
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

const input = (subscription: Subscription, payments: Payment[] = []): LedgerInput => ({
  subscription,
  pastPlans: [],
  payments,
});

const today = new Date(2026, 10, 15); // 15 Nov 2026, a Sunday
const november = monthStart(today);
const rates = { USD: 1, EUR: 0.5 };

describe('weekdayOrder', () => {
  it('starts on the phone setting, Sunday when unknown', () => {
    expect(weekdayOrder(1)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(weekdayOrder(2)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(weekdayOrder(7)).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(weekdayOrder(0)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});

describe('calendarMonth', () => {
  it('lays the month out in full weeks from the first weekday', () => {
    // 1 Nov 2026 is a Sunday.
    const sunday = calendarMonth([], november, today, rates, 'USD', 1);
    expect(sunday.weeks[0][0]?.day).toBe(1);
    const monday = calendarMonth([], november, today, rates, 'USD', 2);
    expect(monday.weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(monday.weeks[0][6]?.day).toBe(1);
    for (const grid of [sunday, monday]) {
      expect(grid.weeks.every((week) => week.length === 7)).toBe(true);
      expect(grid.weeks.flat().filter(Boolean)).toHaveLength(30);
    }
  });

  it('puts each charge on its day and splits paid from still due', () => {
    const month = calendarMonth(
      [
        input(sub({ id: 1, nextChargeDate: '2026-11-20' })),
        input(sub({ id: 2, name: 'Gym', amountMinor: 500, billingUnit: 'week' })),
      ],
      november,
      today,
      rates,
      'USD',
    );
    // Gym weekly from 20 Nov back: 6, 13, 20, 27 Nov.
    expect(month.chargeDays.map((d) => d.day)).toEqual([6, 13, 20, 27]);
    const twentieth = month.chargeDays.find((d) => d.day === 20)!;
    expect(twentieth.charges.map((c) => c.name)).toEqual(['Netflix', 'Gym']);
    expect(twentieth.totalMinor).toBe(1500);
    expect(month.paidMinor).toBe(1000);
    expect(month.dueMinor).toBe(2000);
    expect(month.chargeDays[0].charges[0].past).toBe(true);
  });

  it('counts today as still due', () => {
    const month = calendarMonth(
      [input(sub({ nextChargeDate: '2026-11-15' }))],
      november,
      today,
      rates,
      'USD',
    );
    expect(month.paidMinor).toBe(0);
    expect(month.dueMinor).toBe(1000);
  });

  it('shows amounts in the totals currency and keeps the original', () => {
    const month = calendarMonth(
      [input(sub({ currency: 'EUR', amountMinor: 1000 }))],
      november,
      today,
      rates,
      'USD',
    );
    const charge = month.chargeDays[0].charges[0];
    expect(charge.amountMinor).toBe(1000);
    expect(charge.currency).toBe('EUR');
    expect(charge.shownMinor).toBe(2000);
  });

  it('uses logged bills for past days and leaves out charges after a cancel', () => {
    const bill: Payment = {
      id: 1,
      subscriptionId: 1,
      paidOn: '2026-11-03',
      amountMinor: 4321,
      currency: 'USD',
    };
    const month = calendarMonth(
      [
        input(sub({ id: 1, variableAmount: true, nextChargeDate: '2026-12-03' }), [bill]),
        input(sub({ id: 2, status: 'cancelled', statusSince: '2026-11-18' })),
      ],
      november,
      today,
      rates,
      'USD',
    );
    expect(month.chargeDays.map((d) => [d.day, d.totalMinor])).toEqual([[3, 4321]]);
    expect(month.chargeDays[0].charges[0].logged).toBe(true);
  });

  it('shows a later month from the schedule alone', () => {
    const month = calendarMonth([input(sub({}))], monthStart(today, 2), today, rates, 'USD');
    expect(month.chargeDays.map((d) => d.date)).toEqual(['2027-01-20']);
    expect(month.paidMinor).toBe(0);
  });
});

describe('convertMinor', () => {
  it('converts through USD and counts unknown currencies as is', () => {
    expect(convertMinor(1000, 'EUR', 'USD', rates)).toBe(2000);
    expect(convertMinor(1000, 'USD', 'EUR', rates)).toBe(500);
    expect(convertMinor(1000, 'XYZ', 'USD', rates)).toBe(1000);
  });
});

describe('compactAmount', () => {
  it('keeps one decimal under 10 and shortens large amounts', () => {
    expect(compactAmount(999)).toBe('10');
    expect(compactAmount(249)).toBe('2.5');
    expect(compactAmount(300)).toBe('3');
    expect(compactAmount(45_000)).toBe('450');
    expect(compactAmount(125_000)).toBe('1.3k');
    expect(compactAmount(34_900_000)).toBe('349k');
    expect(compactAmount(240_000_000)).toBe('2.4M');
  });
});

describe('byCurrency', () => {
  it('adds a day up per currency paid in, the biggest first', () => {
    const month = calendarMonth(
      [
        input(sub({ id: 1, currency: 'EUR', amountMinor: 300 })),
        input(sub({ id: 2, currency: 'USD', amountMinor: 500 })),
        input(sub({ id: 3, currency: 'EUR', amountMinor: 400 })),
      ],
      november,
      today,
      rates,
      'USD',
    );
    expect(month.chargeDays[0].byCurrency).toEqual([
      { currency: 'EUR', amountMinor: 700, shownMinor: 1400 },
      { currency: 'USD', amountMinor: 500, shownMinor: 500 },
    ]);
  });
});
