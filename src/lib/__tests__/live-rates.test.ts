import {
  LIVE_RATE_URLS,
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
