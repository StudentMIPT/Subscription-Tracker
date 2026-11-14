import { labelledMonths, monthAxisLabel } from '@/components/spending-chart';

describe('X-axis labels', () => {
  // Dec 2025 to May 2027: 12 months up to Nov 2026, then 6 planned.
  const months = Array.from({ length: 18 }, (_, i) => new Date(2025, 11 + i, 1));

  it('labels each quarter and the selected month, without crowding the selected one', () => {
    // Selected: Nov 2026 (index 11). Oct 2026 and Jan 2027 sit too close, so they are left out.
    expect([...labelledMonths(months, 11)].sort((a, b) => a - b)).toEqual([1, 4, 7, 11, 16]);
  });

  it('adds the year to January only', () => {
    expect(monthAxisLabel(new Date(2027, 0, 1))).toBe("Jan '27");
    expect(monthAxisLabel(new Date(2026, 3, 1))).toBe('Apr');
  });
});
