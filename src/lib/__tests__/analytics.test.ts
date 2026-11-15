import {
  chargeGroup,
  filterChoices,
  filterCount,
  matchesFilter,
  chartGroupKeys,
  groupTotals,
  monthKey,
  monthsBetween,
  parseMonthKey,
  periodRange,
  periodStart,
  spendingByMonth,
  spendingSummary,
  topGroups,
  withoutGroups,
} from '@/lib/analytics';
import type { Charge } from '@/lib/ledger';
import type { Converter } from '@/lib/rate-history';

const today = new Date(2026, 9, 16);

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

  it('groups by category, subcategory, subscription, payment method, country or currency', () => {
    const names = {
      noCategory: 'No category',
      noPaymentMethod: 'No method',
      noCountry: 'No country',
    };
    const c = charge({ subscriptionId: 7, name: 'Spotify', category: '', subcategory: 'Music' });
    expect(chargeGroup(c, 'category', names)).toEqual({
      key: 'No category',
      label: 'No category',
    });
    expect(chargeGroup(c, 'subcategory', names)).toEqual({
      key: 'No category › Music',
      label: 'Music',
    });
    expect(chargeGroup(charge({ category: 'Video' }), 'subcategory', names)).toEqual({
      key: 'Video',
      label: 'Video',
    });
    expect(chargeGroup(c, 'subscription', names)).toEqual({ key: '#7', label: 'Spotify' });
    const paid = charge({ paymentMethod: 'TBC Visa', currency: 'GEL' });
    const countryOf = (m: string) => (m === 'TBC Visa' ? 'Georgia' : '');
    expect(chargeGroup(paid, 'paymentMethod', names).label).toBe('TBC Visa');
    expect(chargeGroup(paid, 'country', names, countryOf).label).toBe('Georgia');
    expect(chargeGroup(charge({ paymentMethod: 'Cash' }), 'country', names, countryOf).label).toBe(
      'No country',
    );
    expect(chargeGroup(charge({}), 'paymentMethod', names).label).toBe('No method');
    expect(chargeGroup(paid, 'currency', names).label).toBe('GEL');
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

  it('finds where a Total spent period starts', () => {
    const charges = [charge({ date: '2024-05-15' }), charge({ date: '2026-10-01' })];
    expect(periodStart('month', today, charges)).toEqual(new Date(2026, 9, 1));
    expect(periodStart('quarter', today, charges)).toEqual(new Date(2026, 7, 1));
    expect(periodStart('year', today, charges)).toEqual(new Date(2025, 10, 1));
    expect(periodStart('all', today, charges)).toEqual(new Date(2024, 4, 1));
    expect(periodStart('all', today, [])).toEqual(new Date(2026, 9, 1));
    expect(monthsBetween(new Date(2024, 4, 1), today)).toBe(30);
  });

  it('covers a custom range of months', () => {
    expect(monthKey(new Date(2026, 2, 9))).toBe('2026-03');
    expect(parseMonthKey('2026-13')).toBeNull();
    expect(periodRange('custom', today, [], { from: '2025-03', to: '2025-05' })).toEqual({
      from: new Date(2025, 2, 1),
      months: 3,
    });
    // Reversed ends are swapped; a missing range means the last 12 months.
    expect(periodRange('custom', today, [], { from: '2025-05', to: '2025-03' }).months).toBe(3);
    expect(periodRange('custom', today, [])).toEqual({ from: new Date(2025, 10, 1), months: 12 });
  });

  it('filters charges: any picked value of a kind, every kind with picks', () => {
    const names = {
      noCategory: 'No category',
      noPaymentMethod: 'No method',
      noCountry: 'No country',
    };
    const a = charge({ category: 'Entertainment', paymentMethod: 'Revolut' });
    const b = charge({ category: 'Entertainment', paymentMethod: 'TBC Visa' });
    const c = charge({ category: 'Music', paymentMethod: 'Revolut' });
    const filter = { category: ['Entertainment', 'Video'], paymentMethod: ['Revolut'] };
    expect([a, b, c].map((x) => matchesFilter(x, filter, names))).toEqual([true, false, false]);
    expect(matchesFilter(c, {}, names)).toBe(true);
    expect(filterCount(filter)).toBe(3);
    expect(filterChoices([a, b, c], names).category.map((g) => g.label)).toEqual([
      'Entertainment',
      'Music',
    ]);
  });
});
