import {
  iconColors,
  parseIcon,
  lastChargeOnOrBefore,
  statusOn,
  totalSpent,
  type PastPlan,
  activePaymentMethods,
  suggest,
  addInterval,
  afterScheduledPlan,
  formatMoney,
  parseScheduledPlan,
  monthlyCostMinor,
  monthlyTotalMinor,
  parseAmount,
  parseDateString,
  presetFor,
  toDateString,
  upcomingChargeDate,
  type Subscription,
} from '@/lib/subscription';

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
    expect(formatMoney(1491264, 'USD', { whole: true })).toBe('$14,913');
    expect(formatMoney(1491249, 'USD', { whole: true })).toBe('$14,912');
  });
});

describe('list', () => {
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

describe('totalSpent', () => {
  const today = new Date(2026, 9, 17);
  const monthly = sub({ nextChargeDate: '2026-10-20', amountMinor: 1000 });

  it('counts monthly charges from the start date up to today', () => {
    // Charges on the 20th: Jul, Aug, Sep 2026 fall between Jul 1 and Oct 17.
    expect(totalSpent({ ...monthly, startDate: '2026-07-01' }, [], today)).toEqual([
      { currency: 'USD', amountMinor: 3000, charges: 3 },
    ]);
    // A charge on the start date itself counts.
    expect(totalSpent({ ...monthly, startDate: '2026-09-20' }, [], today)?.[0].charges).toBe(1);
  });

  it('works when the stored charge date is in the past', () => {
    const yearly = sub({
      nextChargeDate: '2025-01-05',
      billingUnit: 'year',
      startDate: '2024-01-05',
    });
    expect(totalSpent(yearly, [], today)?.[0].charges).toBe(3);
  });

  it('returns null without a start date and nothing for a future start', () => {
    expect(totalSpent({ ...monthly, startDate: '' }, [], today)).toBeNull();
    expect(totalSpent({ ...monthly, startDate: '2026-12-01' }, [], today)).toEqual([]);
  });

  it('uses each past plan for its own dates', () => {
    // $10 on the 1st from Jan, then $25 on the 15th from Jun 15.
    const current = sub({
      startDate: '2026-01-01',
      amountMinor: 2500,
      nextChargeDate: '2026-06-15',
      planSince: '2026-06-15',
    });
    const past: PastPlan = {
      plan: 'Pro',
      amountMinor: 1000,
      currency: 'USD',
      paymentMethod: '',
      billingCount: 1,
      billingUnit: 'month',
      nextChargeDate: '2026-01-01',
      startsOn: '',
      endsOn: '2026-06-15',
    };
    // Jan to Jun 1: 6 charges of $10. Jun 15 to Oct 15: 5 charges of $25.
    expect(totalSpent(current, [past], today)).toEqual([
      { currency: 'USD', amountMinor: 6000 + 12500, charges: 11 },
    ]);
  });

  it('stops at the pause or cancel date', () => {
    const cancelled = {
      ...monthly,
      startDate: '2026-07-01',
      status: 'cancelled' as const,
      statusSince: '2026-09-01',
    };
    expect(totalSpent(cancelled, [], today)?.[0].charges).toBe(2);
  });
});

describe('statusOn', () => {
  const today = new Date(2026, 9, 17);
  it('treats a cancel dated later as still active', () => {
    expect(statusOn({ status: 'cancelled', statusSince: '2026-11-01' }, today)).toBe('active');
    expect(statusOn({ status: 'cancelled', statusSince: '2026-10-17' }, today)).toBe('cancelled');
    expect(statusOn({ status: 'paused', statusSince: '' }, today)).toBe('paused');
  });
});

describe('lastChargeOnOrBefore', () => {
  const today = new Date(2026, 9, 17);
  it('steps forward or back to the latest charge not after today', () => {
    const monthly = { billingCount: 1, billingUnit: 'month' as const };
    expect(lastChargeOnOrBefore({ ...monthly, nextChargeDate: '2026-01-31' }, today)).toBe(
      '2026-09-30',
    );
    expect(lastChargeOnOrBefore({ ...monthly, nextChargeDate: '2026-12-05' }, today)).toBe(
      '2026-10-05',
    );
    expect(lastChargeOnOrBefore({ ...monthly, nextChargeDate: '2026-10-17' }, today)).toBe(
      '2026-10-17',
    );
  });
});

describe('icon colours', () => {
  it('reads colours stored as #background/#letter', () => {
    expect(parseIcon('#0090FF/#FFFFFF')).toEqual({ background: '#0090FF', letter: '#FFFFFF' });
  });

  it('falls back to automatic colours for empty or old values', () => {
    expect(parseIcon('')).toBeNull();
    expect(parseIcon('🎬')).toBeNull();
    const auto = iconColors('Netflix', '🎬');
    expect(auto.letter).toBe('#FFFFFF');
    expect(iconColors('Netflix', '')).toEqual(auto);
  });
});

describe('scheduled plan changes', () => {
  const scheduled = {
    plan: 'Max',
    amountMinor: 10000,
    currency: 'USD',
    billingCount: 1,
    billingUnit: 'month' as const,
    paymentMethod: 'Visa',
    startsOn: '2027-01-05',
  };

  it('reads a stored change and ignores a damaged one', () => {
    expect(parseScheduledPlan(JSON.stringify(scheduled))).toEqual(scheduled);
    expect(parseScheduledPlan('')).toBeNull();
    expect(parseScheduledPlan('{"startsOn":"soon"}')).toBeNull();
    expect(parseScheduledPlan('not json')).toBeNull();
  });

  it('shows the subscription as it will be, with the plan it replaces ending that day', () => {
    const projected = afterScheduledPlan(
      sub({ plan: 'Pro', amountMinor: 2000, planSince: '2026-03-05', scheduledPlan: scheduled }),
    );
    expect(projected?.subscription).toMatchObject({
      plan: 'Max',
      amountMinor: 10000,
      nextChargeDate: '2027-01-05',
      planSince: '2027-01-05',
      scheduledPlan: null,
    });
    expect(projected?.replaced).toMatchObject({
      plan: 'Pro',
      amountMinor: 2000,
      startsOn: '2026-03-05',
      endsOn: '2027-01-05',
    });
    expect(afterScheduledPlan(sub({}))).toBeNull();
  });
});
