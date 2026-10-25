import {
  chargesSinceStart,
  activePaymentMethods,
  suggest,
  addInterval,
  formatMoney,
  monthlyCostMinor,
  monthlyTotalMinor,
  parseAmount,
  parseDateString,
  presetFor,
  sortForList,
  toDateString,
  upcomingChargeDate,
  type Subscription,
} from '@/lib/subscription';

function sub(overrides: Partial<Subscription>): Subscription {
  return {
    id: 1,
    name: 'Netflix',
    plan: '',
    amountMinor: 1299,
    currency: 'USD',
    billingCount: 1,
    billingUnit: 'month',
    nextChargeDate: '2026-10-20',
    startDate: '',
    category: 'Video',
    paymentMethod: '',
    status: 'active',
    notes: '',
    archived: false,
    ...overrides,
  };
}

const day = (value: string) => parseDateString(value)!;

describe('dates', () => {
  it('round-trips YYYY-MM-DD and rejects invalid dates', () => {
    expect(toDateString(day('2026-02-28'))).toBe('2026-02-28');
    expect(parseDateString('2026-02-30')).toBeNull();
    expect(parseDateString('20-10-2026')).toBeNull();
  });

  it('clamps month steps to the end of shorter months', () => {
    expect(toDateString(addInterval(day('2026-01-31'), 1, 'month'))).toBe('2026-02-28');
    expect(toDateString(addInterval(day('2024-02-29'), 1, 'year'))).toBe('2025-02-28');
    expect(toDateString(addInterval(day('2026-12-30'), 1, 'week'))).toBe('2027-01-06');
  });

  it('rolls a past charge date forward without drifting off the 31st', () => {
    const s = sub({ nextChargeDate: '2026-01-31' });
    expect(toDateString(upcomingChargeDate(s, day('2026-02-15'))!)).toBe('2026-02-28');
    expect(toDateString(upcomingChargeDate(s, day('2026-03-01'))!)).toBe('2026-03-31');
  });

  it('keeps a future or same-day charge date as is', () => {
    const s = sub({ nextChargeDate: '2026-10-20' });
    expect(toDateString(upcomingChargeDate(s, day('2026-10-20'))!)).toBe('2026-10-20');
    expect(toDateString(upcomingChargeDate(s, day('2026-10-01'))!)).toBe('2026-10-20');
  });
});

describe('money', () => {
  it('parses prices with a dot or a comma', () => {
    expect(parseAmount('9.99')).toBe(999);
    expect(parseAmount('9,99')).toBe(999);
    expect(parseAmount('1 299.5')).toBe(129950);
    expect(parseAmount('12')).toBe(1200);
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('1.999')).toBeNull();
  });

  it('normalizes every billing period to a monthly cost', () => {
    expect(monthlyCostMinor(sub({ amountMinor: 12000, billingUnit: 'year' }))).toBe(1000);
    expect(monthlyCostMinor(sub({ amountMinor: 3000, billingCount: 3 }))).toBe(1000);
    expect(monthlyCostMinor(sub({ amountMinor: 1200, billingUnit: 'week' }))).toBe(5200);
  });

  it('totals only active, non-archived subscriptions', () => {
    const total = monthlyTotalMinor([
      sub({ amountMinor: 1000 }),
      sub({ amountMinor: 500, status: 'trial' }),
      sub({ amountMinor: 700, status: 'cancelled' }),
      sub({ amountMinor: 900, archived: true }),
    ]);
    expect(total).toBe(1000);
  });

  it('formats money in the given currency', () => {
    expect(formatMoney(1299, 'USD')).toBe('$12.99');
  });
});

describe('list', () => {
  it('sorts active by next charge, then paused, then cancelled', () => {
    const today = day('2026-10-15');
    const sorted = sortForList(
      [
        sub({ id: 1, name: 'Cancelled', status: 'cancelled', nextChargeDate: '2026-10-16' }),
        sub({ id: 2, name: 'Later', nextChargeDate: '2026-11-01' }),
        sub({ id: 3, name: 'Paused', status: 'paused', nextChargeDate: '2026-10-16' }),
        sub({ id: 4, name: 'Soon', status: 'trial', nextChargeDate: '2026-10-17' }),
      ],
      today,
    );
    expect(sorted.map((s) => s.name)).toEqual(['Soon', 'Later', 'Paused', 'Cancelled']);
  });

  it('maps intervals back to presets', () => {
    expect(presetFor(3, 'month')).toBe('quarterly');
    expect(presetFor(1, 'year')).toBe('yearly');
    expect(presetFor(2, 'week')).toBe('custom');
  });
});

describe('suggest', () => {
  const options = ['Netflix', 'YouTube Premium', 'YouTube Music', 'Apple Music'];

  it('suggests options starting with the text first, then ones with a matching word', () => {
    expect(suggest(options, 'you')).toEqual(['YouTube Premium', 'YouTube Music']);
    expect(suggest(options, 'mus')).toEqual(['YouTube Music', 'Apple Music']);
  });

  it('suggests nothing for empty text or an exact match', () => {
    expect(suggest(options, ' ')).toEqual([]);
    expect(suggest(options, 'netflix')).toEqual([]);
  });
});

describe('activePaymentMethods', () => {
  it('lists methods of subscriptions still being paid, most used first', () => {
    const subs = [
      sub({ paymentMethod: 'Visa 1111' }),
      sub({ paymentMethod: 'Mir 2222' }),
      sub({ paymentMethod: 'Mir 2222 ' }),
      sub({ paymentMethod: 'Old card', status: 'cancelled' }),
      sub({ paymentMethod: 'Archived card', archived: true }),
      sub({ paymentMethod: '' }),
    ];
    expect(activePaymentMethods(subs)).toEqual(['Mir 2222', 'Visa 1111']);
  });
});

describe('chargesSinceStart', () => {
  const today = new Date(2026, 9, 17);
  const monthly = { nextChargeDate: '2026-10-20', billingCount: 1, billingUnit: 'month' as const };

  it('counts monthly charges from the start date up to today', () => {
    // Charges on the 20th: Jul, Aug, Sep 2026 fall between Jul 1 and Oct 17.
    expect(chargesSinceStart({ ...monthly, startDate: '2026-07-01' }, today)).toBe(3);
    // A charge on the start date itself counts.
    expect(chargesSinceStart({ ...monthly, startDate: '2026-09-20' }, today)).toBe(1);
  });

  it('works when the stored charge date is in the past', () => {
    const sub = { nextChargeDate: '2025-01-05', billingCount: 1, billingUnit: 'year' as const };
    expect(chargesSinceStart({ ...sub, startDate: '2024-01-05' }, today)).toBe(3);
  });

  it('returns null without a start date and 0 for a future start', () => {
    expect(chargesSinceStart({ ...monthly, startDate: '' }, today)).toBeNull();
    expect(chargesSinceStart({ ...monthly, startDate: '2026-12-01' }, today)).toBe(0);
  });
});
