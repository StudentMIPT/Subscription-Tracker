import {
  chargeGroup,
  chartGroupKeys,
  groupTotals,
  mostExpensive,
  spendingByMonth,
  spendingSummary,
  topGroups,
  withoutGroups,
} from '@/lib/analytics';
import type { Charge } from '@/lib/ledger';
import type { Converter } from '@/lib/rate-history';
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

describe('mostExpensive', () => {
  it('ranks active subscriptions by monthly cost, ties by name', () => {
    expect(mostExpensive(subs).map((s) => s.name)).toEqual(['Netflix', 'iCloud', 'YouTube']);
  });
});

describe('spending over time', () => {
  const charge = (overrides: Partial<Charge>): Charge => ({
    subscriptionId: 1,
    name: 'Netflix',
    date: '2026-10-05',
    amountMinor: 1200,
    currency: 'USD',
    category: 'Video',
    subcategory: '',
    paymentMethod: '',
    billingCount: 1,
    billingUnit: 'month',
    logged: false,
    ...overrides,
  });
  const same: Converter = (amount) => amount;

  it('puts a paid charge in its own month', () => {
    const months = spendingByMonth(
      [charge({ date: '2026-02-10', amountMinor: 12000, billingUnit: 'year' })],
      same,
      {
        from: new Date(2026, 0, 1),
        months: 3,
        mode: 'paid',
      },
    );
    expect(months.map((m) => m.totalMinor)).toEqual([0, 12000, 0]);
  });

  it('spreads a yearly charge over the days it pays for', () => {
    const months = spendingByMonth(
      [charge({ date: '2026-01-01', amountMinor: 36500, billingUnit: 'year' })],
      same,
      { from: new Date(2026, 0, 1), months: 3, mode: 'spread' },
    );
    expect(months.map((m) => m.totalMinor)).toEqual([3100, 2800, 3100]);
  });

  it('groups and picks the biggest groups', () => {
    const months = spendingByMonth(
      [
        charge({ category: 'Video', amountMinor: 500 }),
        charge({ category: 'Music', amountMinor: 900 }),
        charge({ category: 'Cloud', amountMinor: 100 }),
      ],
      same,
      { from: new Date(2026, 9, 1), months: 1, mode: 'paid', groupOf: (c) => c.category },
    );
    expect(months[0].groups).toEqual({ Video: 500, Music: 900, Cloud: 100 });
    expect(topGroups(months, 2)).toEqual(['Music', 'Video']);
  });

  it('summarises the last 12 months and compares with the year before', () => {
    const charges = [
      charge({ date: '2025-06-01', amountMinor: 1000 }),
      charge({ date: '2026-01-01', amountMinor: 1000 }),
      charge({ date: '2026-10-01', amountMinor: 2000 }),
    ];
    const summary = spendingSummary(charges, same, today, 'paid');
    expect(summary.months).toHaveLength(12);
    expect(summary.thisMonthMinor).toBe(2000);
    expect(summary.last12Minor).toBe(3000);
    expect(summary.previous12Minor).toBe(1000);
    // Spending began 17 months ago, so the average uses all 12 months.
    expect(summary.averageMinor).toBe(250);
  });

  it('averages over the months since spending began', () => {
    const summary = spendingSummary(
      [
        charge({ date: '2026-09-01', amountMinor: 1000 }),
        charge({ date: '2026-10-01', amountMinor: 1000 }),
      ],
      same,
      today,
      'paid',
    );
    expect(summary.averageMinor).toBe(1000);
    expect(summary.previous12Minor).toBeNull();
  });

  it('adds the planned months after the current one without counting them in the totals', () => {
    const summary = spendingSummary(
      [
        charge({ date: '2026-10-01', amountMinor: 1000 }),
        charge({ date: '2026-11-01', amountMinor: 1000 }),
        charge({ date: '2027-01-01', amountMinor: 3000 }),
      ],
      same,
      today,
      'paid',
      undefined,
      6,
    );
    expect(summary.months).toHaveLength(12);
    expect(summary.ahead.map((m) => m.month.getMonth())).toEqual([10, 11, 0, 1, 2, 3]);
    expect(summary.ahead.map((m) => m.totalMinor)).toEqual([1000, 0, 3000, 0, 0, 0]);
    expect(summary.last12Minor).toBe(1000);
  });

  it('groups by category, subcategory or subscription', () => {
    const c = charge({ subscriptionId: 7, name: 'Spotify', category: '', subcategory: 'Music' });
    expect(chargeGroup(c, 'category', 'No category')).toEqual({
      key: 'No category',
      label: 'No category',
    });
    expect(chargeGroup(c, 'subcategory', 'No category')).toEqual({
      key: 'No category › Music',
      label: 'Music',
    });
    expect(chargeGroup(charge({ category: 'Video' }), 'subcategory', 'x')).toEqual({
      key: 'Video',
      label: 'Video',
    });
    expect(chargeGroup(c, 'subscription', 'No category')).toEqual({ key: '#7', label: 'Spotify' });
  });

  it('takes hidden groups out of the groups and the totals', () => {
    const months = withoutGroups(
      [{ month: new Date(2026, 9, 1), totalMinor: 1500, groups: { Video: 500, Music: 1000 } }],
      (group) => group === 'Music',
    );
    expect(months[0]).toEqual({
      month: new Date(2026, 9, 1),
      totalMinor: 500,
      groups: { Video: 500 },
    });
  });

  it('colours the 5 biggest groups, or the ones you picked', () => {
    const months = [
      {
        month: new Date(2026, 9, 1),
        totalMinor: 0,
        groups: { A: 600, B: 500, C: 400, D: 300, E: 200, F: 100, G: 0 },
      },
    ];
    expect(groupTotals(months).map((g) => g.key)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(chartGroupKeys(months, undefined, 8)).toEqual(['A', 'B', 'C', 'D', 'E']);
    // Picked order is kept; groups with nothing spent and anything past the limit are left out.
    expect(chartGroupKeys(months, ['F', 'G', 'Gone', 'A', 'B'], 2)).toEqual(['F', 'A']);
    expect(chartGroupKeys(months, [], 8)).toEqual([]);
  });
});
