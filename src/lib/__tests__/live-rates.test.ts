import {
  LIVE_RATE_URLS,
  datedRateUrls,
  missingRateDates,
  rateDateFor,
  downloadLiveRates,
  needsRefresh,
  parseCurrencyApi,
} from '@/lib/live-rates';

const file = { date: '2026-10-16', usd: { eur: 0.86, rub: 81.5, btc: 0.00001, kzt: 0, xyz: 3 } };

function response(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 500, json: async () => body } as Response;
}

describe('parseCurrencyApi', () => {
  it('keeps known currencies with a positive rate, in upper case', () => {
    expect(parseCurrencyApi(file)).toEqual({
      date: '2026-10-16',
      rates: { EUR: 0.86, RUB: 81.5, USD: 1 },
    });
  });

  it('rejects files that do not look right', () => {
    expect(parseCurrencyApi(null)).toBeNull();
    expect(parseCurrencyApi({ date: 'today', usd: { eur: 1 } })).toBeNull();
    expect(parseCurrencyApi({ date: '2026-10-16', eur: { usd: 1 } })).toBeNull();
    expect(parseCurrencyApi({ date: '2026-10-16', usd: { btc: 1 } })).toBeNull();
  });
});

describe('needsRefresh', () => {
  const now = new Date(2026, 9, 17, 9, 0);
  it('refreshes when nothing is saved or the rates are from an earlier day', () => {
    expect(needsRefresh(null, now)).toBe(true);
    const yesterday = new Date(2026, 9, 16, 23, 0).toISOString();
    expect(needsRefresh({ date: '2026-10-16', fetchedAt: yesterday, rates: {} }, now)).toBe(true);
  });

  it('keeps rates downloaded earlier today', () => {
    const early = new Date(2026, 9, 17, 1, 0).toISOString();
    expect(needsRefresh({ date: '2026-10-16', fetchedAt: early, rates: {} }, now)).toBe(false);
  });
});

describe('downloadLiveRates', () => {
  const now = new Date('2026-10-17T09:00:00Z');

  it('falls back to the second mirror when the first fails', async () => {
    const fetchFn = jest
      .fn()
      .mockResolvedValueOnce(response({}, false))
      .mockResolvedValueOnce(response(file));
    const live = await downloadLiveRates(fetchFn, now);
    expect(fetchFn.mock.calls.map(([url]) => url)).toEqual(LIVE_RATE_URLS);
    expect(live).toEqual({
      date: '2026-10-16',
      fetchedAt: '2026-10-17T09:00:00.000Z',
      rates: { EUR: 0.86, RUB: 81.5, USD: 1 },
    });
  });

  it('throws when every mirror fails', async () => {
    const fetchFn = jest.fn().mockRejectedValue(new Error('offline'));
    await expect(downloadLiveRates(fetchFn, now)).rejects.toThrow('offline');
  });
});

describe('past rates', () => {
  it('values recent charges at their own day and older ones at the 1st of the month', () => {
    expect(rateDateFor('2026-10-10', '2026-10-16')).toBe('2026-10-10');
    expect(rateDateFor('2026-03-17', '2026-10-16')).toBe('2026-03-01');
  });

  it('needs nothing for today, later days or before the history starts', () => {
    expect(rateDateFor('2026-10-16', '2026-10-16')).toBeNull();
    expect(rateDateFor('2023-05-05', '2026-10-16')).toBeNull();
    expect(rateDateFor('2024-03-20', '2026-10-16')).toBe('2024-03-02');
  });

  it('lists missing days once, oldest first', () => {
    expect(
      missingRateDates(
        ['2026-03-05', '2026-03-17', '2026-02-02', '2026-10-10', '2026-11-01'],
        '2026-10-16',
        new Set(['2026-02-01']),
      ),
    ).toEqual(['2026-03-01', '2026-10-10']);
  });

  it('builds dated URLs for both mirrors', () => {
    expect(datedRateUrls('2025-01-01')).toEqual([
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@2025-01-01/v1/currencies/usd.min.json',
      'https://2025-01-01.currency-api.pages.dev/v1/currencies/usd.min.json',
    ]);
  });
});
