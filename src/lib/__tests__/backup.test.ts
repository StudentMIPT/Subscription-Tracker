import { isSameSubscription, subscriptionsFromCsv, subscriptionsToCsv } from '@/lib/backup';
import { parseCsv, toCsv } from '@/lib/csv';
import { setFormatPrefs, US_FORMAT } from '@/lib/locale';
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

describe('csv', () => {
  it('quotes fields with commas, quotes and line breaks and reads them back', () => {
    const rows = [
      ['a', 'b, c', 'say "hi"'],
      ['line\nbreak', '', 'x'],
    ];
    const text = toCsv(rows);
    expect(text).toBe('a,"b, c","say ""hi"""\r\n"line\nbreak",,x\r\n');
    expect(parseCsv(text)).toEqual(rows);
  });

  it('skips blank lines and a byte order mark', () => {
    expect(parseCsv('﻿a,b\n\n1,2\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });
});

describe('subscriptions CSV', () => {
  it('round-trips every field, archived ones included', () => {
    const subs = [
      sub({ id: 1, notes: 'Family plan, shared' }),
      sub({
        id: 2,
        name: 'Yandex Plus',
        plan: '',
        amountMinor: 39900,
        currency: 'RUB',
        billingCount: 3,
        billingUnit: 'month',
        status: 'paused',
        paymentMethod: 'Mir •• 1234',
        reminderStyle: 'untilDone',
        reminderNote: 'Top up the card, then pay',
        archived: true,
      }),
    ];
    const { items, errors } = subscriptionsFromCsv(subscriptionsToCsv(subs), 'Other');
    expect(errors).toEqual([]);
    expect(items).toEqual(
      subs.map(({ id: _id, planSince: _planSince, scheduledPlan: _scheduled, ...rest }) => rest),
    );
  });

  it('writes prices with a point whatever the phone format', () => {
    setFormatPrefs({ dayFirst: true, decimal: ',', group: '.', hour12: false });
    try {
      const csv = subscriptionsToCsv([sub({ amountMinor: 123456 })]);
      expect(parseCsv(csv)[1]).toContain('1234.56');
    } finally {
      setFormatPrefs(US_FORMAT);
    }
  });

  it('fills in defaults for optional columns, in any order', () => {
    const { items } = subscriptionsFromCsv(
      'next_charge_date,Price,Name\n2026-11-01,"1,99",Music\n',
      'Other',
    );
    expect(items).toEqual([
      {
        name: 'Music',
        icon: '',
        plan: '',
        amountMinor: 199,
        currency: 'USD',
        billingCount: 1,
        billingUnit: 'month',
        nextChargeDate: '2026-11-01',
        startDate: '',
        category: 'Other',
        subcategory: '',
        paymentMethod: '',
        status: 'active',
        statusSince: '',
        notes: '',
        reminderDays: null,
        reminderStyle: null,
        reminderNote: '',
        variableAmount: false,
        archived: false,
      },
    ]);
  });

  it('reports bad rows with their line number and keeps the good ones', () => {
    const { items, errors } = subscriptionsFromCsv(
      [
        'name,price,currency,next_charge_date,billing_unit',
        'Good,5,EUR,2026-11-01,year',
        ',5,USD,2026-11-01,month',
        'Bad price,free,USD,2026-11-01,month',
        'Bad currency,5,XYZ,2026-11-01,month',
        'Bad date,5,USD,01.11.2026,month',
        'Bad unit,5,USD,2026-11-01,fortnight',
      ].join('\n'),
      'Other',
    );
    expect(items.map((i) => i.name)).toEqual(['Good']);
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5, 6, 7]);
    expect(errors[2].message).toContain('XYZ');
  });

  it('rejects a file without the required columns', () => {
    expect(subscriptionsFromCsv('title,cost\nA,1\n', 'Other')).toEqual({
      items: [],
      errors: [{ line: 1, message: 'Missing columns: name, price, next_charge_date.' }],
    });
  });
});

describe('isSameSubscription', () => {
  it('matches on name (any case), price, currency, billing and date', () => {
    expect(isSameSubscription(sub({}), sub({ name: 'netflix ', notes: 'other' }))).toBe(true);
    expect(isSameSubscription(sub({}), sub({ currency: 'EUR' }))).toBe(false);
  });
});
