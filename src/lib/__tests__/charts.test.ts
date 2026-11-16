import { chargeGroup } from '@/lib/analytics';
import {
  builtInChart,
  chartBuckets,
  chartRange,
  currentBucket,
  defaultCharts,
  missingBuiltIns,
  moveChart,
  normalizeCharts,
  stackOptions,
} from '@/lib/charts';
import type { Charge } from '@/lib/ledger';
import type { Converter } from '@/lib/rate-history';

const today = new Date(2026, 10, 15);
const same: Converter = (amount) => amount;
const fallbacks = { noCategory: 'No category', noPaymentMethod: 'None', noCountry: 'Unknown' };

const charge = (overrides: Partial<Charge>): Charge => ({
  subscriptionId: 1,
  name: 'Netflix',
  date: '2026-10-05',
  amountMinor: 1200,
  currency: 'USD',
  category: 'Video',
  subcategory: '',
  paymentMethod: 'Revolut',
  billingCount: 1,
  billingUnit: 'month',
  logged: false,
  ...overrides,
});

const byCategory = (c: Charge) => chargeGroup(c, 'category', fallbacks).key;
const byMethod = (c: Charge) => chargeGroup(c, 'paymentMethod', fallbacks).key;

describe('chart buckets', () => {
  const charges = [
    charge({ date: '2026-01-10' }),
    charge({ date: '2026-02-10', category: 'Music', amountMinor: 500 }),
    charge({ date: '2026-04-10', paymentMethod: 'Wise', amountMinor: 300 }),
    charge({ date: '2026-11-20', amountMinor: 1000 }),
  ];

  it('adds months up into calendar quarters, keeping the stack', () => {
    const buckets = chartBuckets(charges, same, {
      x: 'quarter',
      from: new Date(2026, 0, 1),
      months: 12,
      mode: 'paid',
      today,
      xOf: () => '',
      stackOf: byCategory,
    });
    expect(buckets.map((b) => b.key)).toEqual(['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4']);
    expect(buckets[0]).toMatchObject({ totalMinor: 1700, groups: { Video: 1200, Music: 500 } });
    expect(buckets[2].totalMinor).toBe(0);
    expect(buckets.every((b) => !b.ahead)).toBe(true);
  });

  it('marks a step of time that is wholly after this month as planned', () => {
    const buckets = chartBuckets(charges, same, {
      x: 'month',
      from: new Date(2026, 9, 1),
      months: 3,
      mode: 'paid',
      today,
      xOf: () => '',
      stackOf: () => '',
    });
    expect(buckets.map((b) => b.ahead)).toEqual([false, false, true]);
    expect(currentBucket(buckets, today)).toBe(1);
  });

  it('draws one row per group, biggest first, split by the stack', () => {
    const buckets = chartBuckets(charges, same, {
      x: 'paymentMethod',
      from: new Date(2026, 0, 1),
      months: 12,
      mode: 'paid',
      today,
      xOf: byMethod,
      stackOf: byCategory,
    });
    expect(buckets.map((b) => [b.key, b.totalMinor])).toEqual([
      ['Revolut', 2700],
      ['Wise', 300],
    ]);
    expect(buckets[0].groups).toEqual({ Video: 2200, Music: 500 });
  });
});

describe('chart range', () => {
  it('adds the planned months after the period', () => {
    const range = chartRange({ period: 'year', planned: 6 }, today, []);
    expect(range.from).toEqual(new Date(2025, 11, 1));
    expect(range.months).toBe(18);
    expect(chartRange({ period: 'year', planned: 12 }, today, []).months).toBe(24);
  });

  it('keeps a custom period that already reaches past the planned months', () => {
    const range = chartRange(
      { period: 'custom', from: '2026-01', to: '2027-12', planned: 6 },
      today,
      [],
    );
    expect(range.months).toBe(24);
  });
});

describe('chart definitions', () => {
  it('keeps the choices made before charts were customizable', () => {
    const [perMonth, totals, byMethodChart] = defaultCharts({
      groupBy: 'subscription',
      hidden: { subscription: ['#3'] },
      picked: {},
      excluded: {},
      totals: { groupBy: 'currency', period: 'custom', from: '2026-01', to: '2026-06' },
    });
    expect(perMonth).toMatchObject({ x: 'month', stack: 'subscription', planned: 6 });
    expect(perMonth.hidden).toEqual({ subscription: ['#3'] });
    expect(totals).toMatchObject({ x: 'currency', period: 'custom', from: '2026-01' });
    expect(byMethodChart.quick.x).toEqual(['paymentMethod', 'country']);
  });

  it('never offers the colours the same thing as the bars', () => {
    expect(stackOptions('category')).not.toContain('category');
    expect(stackOptions('month')).toContain('category');
    expect(stackOptions('month')[0]).toBe('none');
  });

  it('reads saved charts safely', () => {
    const read = normalizeCharts([
      { id: 'a', x: 'category', stack: 'category', period: 'nonsense', quick: { x: ['bogus'] } },
      { id: 'a', x: 'month' },
      'junk',
      { x: 'month' },
    ]);
    expect(read).toHaveLength(1);
    expect(read?.[0]).toMatchObject({ id: 'a', x: 'category', stack: 'none', period: 'year' });
    expect(read?.[0].quick.x).toBeUndefined();
    expect(normalizeCharts(null)).toBeNull();
    // The first version saved planned months as on or off.
    const planned = normalizeCharts([
      { id: 'b', planned: true },
      { id: 'c', planned: 99 },
      { id: 'd', planned: 'x' },
    ]);
    expect(planned?.map((c) => c.planned)).toEqual([6, 24, 0]);
  });

  it('finds deleted ready-made charts and moves charts within the list', () => {
    const charts = [builtInChart('perMonth'), builtInChart('byMethod')];
    expect(missingBuiltIns(charts)).toEqual(['totals']);
    expect(moveChart(charts, 0, 1).map((c) => c.builtIn)).toEqual(['byMethod', 'perMonth']);
    expect(moveChart(charts, 0, -1)).toBe(charts);
  });
});
