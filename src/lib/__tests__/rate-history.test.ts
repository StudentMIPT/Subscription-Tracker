import { makeConverter, type RateSnapshot } from '@/lib/rate-history';

const current = { USD: 1, EUR: 0.9, RUB: 100 };
const history: RateSnapshot[] = [
  { date: '2025-01-01', rates: { USD: 1, EUR: 0.8, RUB: 80 } },
  { date: '2025-06-01', rates: { USD: 1, EUR: 0.85 } },
];

describe('makeConverter', () => {
  const toEur = makeConverter(history, current, 'EUR', '2026-10-16');

  it('leaves amounts already in the target currency', () => {
    expect(toEur(1234, 'EUR', '2020-01-01')).toBe(1234);
  });

  it("uses the closest earlier day's rates", () => {
    expect(toEur(1000, 'USD', '2025-03-10')).toBe(800);
    expect(toEur(1000, 'USD', '2025-07-01')).toBe(850);
  });

  it('uses the earliest saved day for older charges', () => {
    expect(toEur(1000, 'USD', '2023-05-05')).toBe(800);
  });

  it('uses current rates from today on and for currencies a day lacks', () => {
    expect(toEur(1000, 'USD', '2026-10-16')).toBe(900);
    // 2025-06-01 has no RUB, so RUB falls back to today's 100.
    expect(toEur(10000, 'RUB', '2025-07-01')).toBe(85);
  });

  it('counts an amount with no rate as is', () => {
    expect(toEur(500, 'XYZ', '2025-07-01')).toBe(500);
  });

  it('works with no saved history', () => {
    expect(makeConverter([], current, 'RUB', '2026-10-16')(900, 'EUR', '2025-01-01')).toBe(100000);
  });
});
