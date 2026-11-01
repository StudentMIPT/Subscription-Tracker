import { mostExpensive, totalsByCategory, upcomingByMonth } from '@/lib/analytics';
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

const today = new Date(2026, 9, 16);
const subs = [
  sub({ id: 1, name: 'Netflix', amountMinor: 1500, category: 'Video' }),
  sub({ id: 2, name: 'YouTube', amountMinor: 1000, category: 'Video' }),
  sub({
    id: 3,
    name: 'iCloud',
    plan: '',
    amountMinor: 12000,
    billingUnit: 'year',
    nextChargeDate: '2027-01-05',
    startDate: '',
    category: 'Cloud',
  }),
  sub({ id: 4, name: 'Trial', amountMinor: 99999, status: 'trial' }),
  sub({ id: 5, name: 'Old', amountMinor: 99999, archived: true }),
];

describe('totalsByCategory', () => {
  it('sums monthly cost of active subscriptions per category, biggest first', () => {
    expect(totalsByCategory(subs)).toEqual([
      { category: 'Video', monthlyMinor: 2500 },
      { category: 'Cloud', monthlyMinor: 1000 },
    ]);
  });
});

describe('mostExpensive', () => {
  it('ranks active subscriptions by monthly cost, ties by name', () => {
    expect(mostExpensive(subs).map((s) => s.name)).toEqual(['Netflix', 'iCloud', 'YouTube']);
  });
});

describe('upcomingByMonth', () => {
  it('puts each real charge in its month, yearly plans in full', () => {
    const months = upcomingByMonth(subs, today);
    expect(months.map((m) => m.month)).toEqual([
      new Date(2026, 9, 1),
      new Date(2026, 10, 1),
      new Date(2026, 11, 1),
      new Date(2027, 0, 1),
      new Date(2027, 1, 1),
      new Date(2027, 2, 1),
    ]);
    expect(months.map((m) => m.totalMinor)).toEqual([2500, 2500, 2500, 14500, 2500, 2500]);
  });

  it('counts every charge of a weekly plan', () => {
    const weekly = sub({ amountMinor: 100, billingUnit: 'week', nextChargeDate: '2026-10-16' });
    // Oct 16, 23, 30
    expect(upcomingByMonth([weekly], today, 1)[0].totalMinor).toBe(300);
  });
});
