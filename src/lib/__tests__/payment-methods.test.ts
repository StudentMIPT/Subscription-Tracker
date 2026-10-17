import { describePaymentMethod, knownCountries, type PaymentMethod } from '@/lib/payment-methods';

const card: PaymentMethod = {
  id: 1,
  name: 'Tinkoff Black',
  type: 'card',
  bank: 'Tinkoff',
  country: 'Russia',
  last4: '1234',
  active: true,
};

describe('payment methods', () => {
  it('describes a method, leaving out empty parts', () => {
    expect(describePaymentMethod(card, 'Card')).toBe('Card · Tinkoff · Russia · •• 1234');
    expect(describePaymentMethod({ ...card, bank: '', last4: '' }, 'Card')).toBe('Card · Russia');
  });

  it('lists each country once, A to Z', () => {
    const methods = [
      card,
      { ...card, id: 2, country: 'Georgia' },
      { ...card, id: 3, country: ' Russia ' },
    ];
    expect(knownCountries(methods)).toEqual(['Georgia', 'Russia']);
  });
});
