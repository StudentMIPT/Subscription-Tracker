import { describeEvent, describePlan, editEvent } from '@/lib/history';
import type { Subscription } from '@/lib/subscription';

const before: Subscription = {
  id: 1,
  name: 'Claude',
  plan: 'Pro',
  icon: '',
  reminderDays: null,
  reminderStyle: null,
  reminderNote: '',
  scheduledPlan: null,
  variableAmount: false,
  amountMinor: 2000,
  currency: 'USD',
  billingCount: 1,
  billingUnit: 'month',
  nextChargeDate: '2026-10-20',
  startDate: '',
  category: 'Software',
  subcategory: '',
  paymentMethod: '',
  status: 'active',
  statusSince: '',
  planSince: '',
  notes: '',
  archived: false,
};
const today = new Date(2026, 9, 17);

describe('editEvent', () => {
  it('lists each changed field with old and new values', () => {
    const event = editEvent(
      before,
      { ...before, amountMinor: 2500, status: 'cancelled', statusSince: '2026-11-01' },
      today,
    );
    expect(event && describeEvent(event)).toEqual({
      title: 'Edited',
      lines: ['Price: $20.00 → $25.00', 'Status: Active → Cancelled from Nov 1, 2026'],
    });
  });

  it('ignores a save that changes nothing, even if the stored date moved to the next charge', () => {
    const anchor = { ...before, nextChargeDate: '2026-08-20' };
    expect(editEvent(anchor, { ...anchor, nextChargeDate: '2026-10-20' }, today)).toBeNull();
  });
});

describe('describeEvent', () => {
  it('describes a plan change', () => {
    const from = {
      plan: 'Pro',
      amountMinor: 2000,
      currency: 'USD',
      billingCount: 1,
      billingUnit: 'month' as const,
    };
    expect(
      describeEvent({
        kind: 'planChanged',
        date: '2026-10-17',
        from,
        to: { ...from, plan: 'Max', amountMinor: 10000 },
      }),
    ).toEqual({
      title: 'Plan changed from Oct 17, 2026',
      lines: ['Plan: Pro · $20.00 Monthly → Max · $100.00 Monthly'],
    });
  });
});

describe('describePlan', () => {
  const plan = {
    plan: 'Pro',
    amountMinor: 2000,
    currency: 'USD',
    billingCount: 1,
    billingUnit: 'month' as const,
  };
  it('adds the payment method when there is one', () => {
    expect(describePlan({ ...plan, paymentMethod: 'Visa 4242' })).toMatch(/^Pro · .+ · Visa 4242$/);
    expect(describePlan(plan)).not.toContain('Visa');
  });
});
