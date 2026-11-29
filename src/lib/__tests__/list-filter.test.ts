import {
  filterOptions,
  filterSubscriptions,
  isFiltering,
  NO_FILTER,
  orderSubscriptions,
} from '@/lib/list-filter';
import { monthlyCostMinor, type Subscription } from '@/lib/subscription';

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
    nextChargeDate: '2026-12-01',
    startDate: '',
    category: 'Entertainment',
    subcategory: 'Video',
    paymentMethod: 'TBC Visa',
    status: 'active',
    statusSince: '',
    planSince: '',
    notes: '',
    archived: false,
    ...overrides,
  };
}

const today = new Date(2026, 10, 15);
const subs = [
  sub({ id: 1, name: 'Netflix' }),
  sub({ id: 2, name: 'Spotify', plan: 'Family', subcategory: 'Music', paymentMethod: 'Revolut' }),
  sub({ id: 3, name: 'Rent', category: 'Home & utilities', subcategory: '', status: 'paused' }),
  sub({ id: 4, name: 'Kindle', category: 'Reading', status: 'trial' }),
];
const ids = (list: Subscription[]) => list.map((s) => s.id);

describe('filterSubscriptions', () => {
  it('matches every word of the query anywhere, in any case', () => {
    expect(ids(filterSubscriptions(subs, { ...NO_FILTER, query: 'spot' }, today))).toEqual([2]);
    expect(
      ids(filterSubscriptions(subs, { ...NO_FILTER, query: 'family revolut' }, today)),
    ).toEqual([2]);
    expect(ids(filterSubscriptions(subs, { ...NO_FILTER, query: 'VIDEO' }, today))).toEqual([1, 4]);
  });

  it('keeps subscriptions with one of the chosen statuses and categories', () => {
    expect(
      ids(filterSubscriptions(subs, { ...NO_FILTER, statuses: ['active', 'trial'] }, today)),
    ).toEqual([1, 2, 4]);
    expect(
      ids(
        filterSubscriptions(
          subs,
          { query: '', statuses: ['active'], categories: ['Entertainment', 'Reading'] },
          today,
        ),
      ),
    ).toEqual([1, 2]);
  });

  it('knows when anything is filtered', () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
    expect(isFiltering({ ...NO_FILTER, query: '  ' })).toBe(false);
    expect(isFiltering({ ...NO_FILTER, categories: ['Reading'] })).toBe(true);
  });
});

describe('filterOptions', () => {
  it('offers the statuses in use and categories, most used first', () => {
    expect(filterOptions(subs, today)).toEqual({
      statuses: ['trial', 'active', 'paused'],
      categories: ['Entertainment', 'Home & utilities', 'Reading'],
    });
  });
});

describe('orderSubscriptions', () => {
  const list = [
    sub({ id: 1, name: 'Cancelled', status: 'cancelled', nextChargeDate: '2026-11-16' }),
    sub({ id: 2, name: 'Later', nextChargeDate: '2026-12-01', amountMinor: 500 }),
    sub({ id: 3, name: 'Paused', status: 'paused', nextChargeDate: '2026-11-16' }),
    sub({ id: 4, name: 'Soon', status: 'trial', nextChargeDate: '2026-11-17', amountMinor: 900 }),
    sub({
      id: 5,
      name: 'Annual',
      category: 'Reading',
      nextChargeDate: '2027-01-10',
      amountMinor: 24000,
      billingUnit: 'year',
    }),
  ];
  const cost = (s: Subscription) => monthlyCostMinor(s);
  const order = (o: Parameters<typeof orderSubscriptions>[1]) =>
    orderSubscriptions(list, o, today, cost);

  it('sorts by next charge, then paused, then cancelled', () => {
    expect(ids(order('next')[0].subscriptions)).toEqual([4, 2, 5, 3, 1]);
  });

  it('sorts by monthly cost, highest first, keeping status order', () => {
    expect(ids(order('cost')[0].subscriptions)).toEqual([5, 4, 2, 3, 1]);
  });

  it('sorts by name', () => {
    expect(ids(order('name')[0].subscriptions)).toEqual([5, 2, 4, 3, 1]);
  });

  it('groups by category, the costliest first, with what is paid now per month', () => {
    const sections = order('category');
    expect(sections.map((s) => s.title)).toEqual(['Reading', 'Entertainment']);
    expect(sections.map((s) => s.monthlyMinor)).toEqual([2000, 500]);
    expect(ids(sections[1].subscriptions)).toEqual([4, 2, 3, 1]);
  });

  it('gives no sections for an empty list', () => {
    expect(orderSubscriptions([], 'category', today, cost)).toEqual([]);
    expect(orderSubscriptions([], 'next', today, cost)).toEqual([]);
  });
});
