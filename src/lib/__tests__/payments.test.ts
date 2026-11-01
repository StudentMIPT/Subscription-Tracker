import { estimateAmount, paymentsSpent, type Payment } from '@/lib/payments';

const bill = (paidOn: string, amountMinor: number, currency = 'EUR'): Payment => ({
  id: Math.random(),
  subscriptionId: 1,
  paidOn,
  amountMinor,
  currency,
});

describe('estimateAmount', () => {
  it('uses the same month last year when known', () => {
    const bills = [bill('2025-12-05', 9000), bill('2026-09-05', 4000), bill('2026-10-05', 4200)];
    expect(estimateAmount(bills, new Date(2026, 11, 5), 'EUR', 5000)).toBe(9000);
  });

  it('otherwise averages the latest three bills', () => {
    const bills = [
      bill('2026-07-05', 1000),
      bill('2026-08-05', 3000),
      bill('2026-09-05', 4000),
      bill('2026-10-05', 5000),
    ];
    expect(estimateAmount(bills, new Date(2026, 10, 5), 'EUR', 9999)).toBe(4000);
  });

  it('falls back to the entered amount without bills in that currency', () => {
    expect(estimateAmount([], new Date(2026, 10, 5), 'EUR', 4500)).toBe(4500);
    expect(
      estimateAmount([bill('2026-10-05', 100, 'USD')], new Date(2026, 10, 5), 'EUR', 4500),
    ).toBe(4500);
  });
});

describe('paymentsSpent', () => {
  it('totals logged bills up to today per currency', () => {
    const bills = [bill('2026-09-05', 4000), bill('2026-10-05', 4200), bill('2026-12-05', 9000)];
    expect(paymentsSpent(bills, new Date(2026, 10, 1))).toEqual([
      { currency: 'EUR', amountMinor: 8200, charges: 2 },
    ]);
  });
});
