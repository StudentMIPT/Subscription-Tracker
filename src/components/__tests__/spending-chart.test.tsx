import {
  labelledMonths,
  labelledSteps,
  monthAxisLabel,
  stepAxisLabel,
} from '@/components/spending-chart';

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

describe('quarter and year labels', () => {
  it('labels every bar when they fit, and keeps the selected one named when they do not', () => {
    expect([...labelledSteps(4, 3)]).toEqual([0, 1, 2, 3]);
    const many = labelledSteps(12, 10);
    expect(many.has(10)).toBe(true);
    expect(many.size).toBeLessThan(12);
  });

  it('names quarters and years', () => {
    expect(stepAxisLabel(new Date(2026, 3, 1), 'quarter')).toBe("Q2 '26");
    expect(stepAxisLabel(new Date(2026, 0, 1), 'year')).toBe('2026');
  });
});
