import { filterOptions, filterSubscriptions, isFiltering, NO_FILTER } from '@/lib/list-filter';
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
