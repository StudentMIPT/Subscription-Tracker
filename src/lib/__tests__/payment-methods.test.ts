import {
  describePaymentMethod,
  expiryReminderTime,
  expiryState,
  formatExpiry,
  knownCountries,
  parseExpiry,
  type PaymentMethod,
} from '@/lib/payment-methods';

const card: PaymentMethod = {
  id: 1,
  name: 'Tinkoff Black',
  type: 'card',
  bank: 'Tinkoff',
  country: 'Russia',
  last4: '1234',
  expires: '',
  active: true,
};

describe('payment methods', () => {
  it('describes a method, leaving out empty parts', () => {
    expect(describePaymentMethod(card, 'Card')).toBe('Card · Tinkoff · Russia · •• 1234');
    expect(describePaymentMethod({ ...card, bank: '', last4: '' }, 'Card')).toBe('Card · Russia');
    expect(describePaymentMethod({ ...card, expires: '2027-03' }, 'Card')).toBe(
      'Card · Tinkoff · Russia · •• 1234 · 03/27',
    );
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

describe('card expiry', () => {
  it('reads an expiry the way it is printed or typed', () => {
    expect(parseExpiry('03/27')).toBe('2027-03');
    expect(parseExpiry('3/27')).toBe('2027-03');
    expect(parseExpiry('12/2030')).toBe('2030-12');
    expect(parseExpiry('0327')).toBe('2027-03');
    expect(parseExpiry('  ')).toBe('');
    expect(parseExpiry('13/27')).toBeNull();
    expect(parseExpiry('March')).toBeNull();
    expect(formatExpiry('2027-03')).toBe('03/27');
  });

  it('counts a card as working through the end of its expiry month', () => {
    const march = { expires: '2027-03' };
    expect(expiryState(march, new Date(2027, 2, 31))).toBe('soon');
    expect(expiryState(march, new Date(2027, 3, 1))).toBe('expired');
    expect(expiryState(march, new Date(2027, 1, 20))).toBe('soon');
    expect(expiryState(march, new Date(2027, 0, 10))).toBeNull();
    expect(expiryState({ expires: '' }, new Date(2027, 0, 10))).toBeNull();
  });

  it('reminds on the 1st of the expiry month at the reminder time', () => {
    expect(expiryReminderTime('2027-03', 9, 30)).toEqual(new Date(2027, 2, 1, 9, 30));
    expect(expiryReminderTime('', 9, 0)).toBeNull();
  });
});
