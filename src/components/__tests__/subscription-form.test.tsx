import { fireEvent, render, screen } from '@testing-library/react-native';

import { initialFormValues, SubscriptionForm, validateForm } from '@/components/subscription-form';

jest.mock('@/components/date-field', () => ({ DateField: () => null }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));

const defaults = { nextChargeDate: '2026-10-20', category: 'Video' };

function validInput() {
  const result = validateForm({
    ...initialFormValues(null, defaults),
    name: 'Gym',
    price: '30',
  });
  if (!('input' in result)) throw new Error('invalid');
  return result.input;
}

describe('validateForm', () => {
  it('reports missing name and price', () => {
    const result = validateForm(initialFormValues(null, defaults));
    expect(result).toEqual({
      errors: { name: 'Enter a name.', price: 'Enter a price like 9.99.' },
    });
  });

  it('builds an input from a filled form', () => {
    const values = {
      ...initialFormValues(null, defaults),
      name: ' Spotify ',
      price: '10,99',
      preset: 'yearly' as const,
    };
    expect(validateForm(values)).toEqual({
      input: expect.objectContaining({
        name: 'Spotify',
        amountMinor: 1099,
        currency: 'USD',
        billingCount: 1,
        billingUnit: 'year',
        nextChargeDate: '2026-10-20',
        category: 'Video',
        status: 'active',
      }),
    });
  });

  it('counts the schedule from the start date', () => {
    const values = {
      ...initialFormValues(null, defaults),
      name: 'Gym',
      price: '30',
      startDate: '2026-03-31',
    };
    const initial = initialFormValues(null, defaults);
    expect(validateForm(values, initial)).toEqual({
      input: expect.objectContaining({ startDate: '2026-03-31', nextChargeDate: '2026-03-31' }),
    });
  });

  it('keeps the schedule after a plan change unless the start date is edited', () => {
    const stored = {
      ...validInput(),
      startDate: '2025-01-10',
      nextChargeDate: '2026-06-15',
    };
    const initial = initialFormValues(stored, defaults);
    expect(validateForm({ ...initial, notes: 'x' }, initial)).toEqual({
      input: expect.objectContaining({ nextChargeDate: '2026-06-15' }),
    });
    expect(validateForm({ ...initial, startDate: '2025-02-01' }, initial)).toEqual({
      input: expect.objectContaining({ nextChargeDate: '2025-02-01' }),
    });
  });

  it('counts a trial from its first payment', () => {
    const values = {
      ...initialFormValues(null, defaults),
      name: 'Gym',
      price: '30',
      status: 'trial' as const,
      nextChargeDate: '2026-11-01',
    };
    expect(validateForm(values, initialFormValues(null, defaults))).toEqual({
      input: expect.objectContaining({ nextChargeDate: '2026-11-01' }),
    });
  });

  it('validates the custom interval count', () => {
    const values = {
      ...initialFormValues(null, defaults),
      name: 'Gym',
      price: '30',
      preset: 'custom' as const,
      customCount: '0',
    };
    expect(validateForm(values)).toEqual({
      errors: { count: 'Enter a whole number from 1 to 999.' },
    });
  });
});

describe('SubscriptionForm', () => {
  it('shows the custom interval fields only for a custom period', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, defaults)}
        categories={[
          { name: 'Video', subcategories: [] },
          { name: 'Music', subcategories: [] },
        ]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByText('Price (USD)')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Every')).toBeNull();

    await fireEvent.press(screen.getByText('Custom'));
    expect(screen.getByLabelText('Every')).toBeOnTheScreen();
  });

  it('takes an exact number of days for a custom reminder', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, defaults)}
        categories={[]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.queryByLabelText('Reminder')).toBeNull();
    await fireEvent.press(screen.getByText('Custom days'));
    await fireEvent.changeText(screen.getByLabelText('Reminder'), '10');
    expect(screen.getByLabelText('Reminder').props.value).toBe('10');
    expect(screen.getByText('days before')).toBeOnTheScreen();
  });

  it('shows the price in the picked currency', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, defaults)}
        categories={[{ name: 'Video', subcategories: [] }]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    await fireEvent.press(screen.getByLabelText('Currency: USD US Dollar'));
    await fireEvent.changeText(screen.getByLabelText('Search by code or name'), 'euro');
    await fireEvent.press(screen.getByText('Euro'));
    expect(screen.getByText('Price (EUR)')).toBeOnTheScreen();
  });

  it('lists currencies in use first and flags ones without a rate', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, defaults)}
        categories={[{ name: 'Video', subcategories: [] }]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
        currenciesInUse={['JPY']}
        hasRate={(currency) => currency !== 'JPY'}
      />,
    );

    await fireEvent.press(screen.getByLabelText('Currency: USD US Dollar'));
    expect(screen.getByText('Used by your subscriptions')).toBeOnTheScreen();
    expect(screen.getByText('Japanese Yen')).toBeOnTheScreen();
    expect(screen.getByText('no rate')).toBeOnTheScreen();
  });

  it('starts in the default currency and lists favourites first', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, { ...defaults, currency: 'GEL' })}
        categories={[{ name: 'Video', subcategories: [] }]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
        favouriteCurrencies={['RUB', 'EUR']}
      />,
    );

    expect(screen.getByText('Price (GEL)')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText('Currency: GEL Georgian Lari'));
    expect(screen.getByText('Favourites')).toBeOnTheScreen();
    const names = screen.getAllByText(/Russian Ruble|Euro/).map((node) => node.props.children);
    expect(names.slice(0, 2)).toEqual(['Russian Ruble', 'Euro']);
  });

  it('suggests known services and fills in their category', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, defaults)}
        categories={[
          { name: 'Video', subcategories: [] },
          { name: 'Entertainment', subcategories: ['Video', 'Music'] },
        ]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Name'), 'spot');
    await fireEvent.press(screen.getByLabelText('Use Spotify'));
    expect(screen.getByLabelText('Name').props.value).toBe('Spotify');
    expect(screen.getByRole('radio', { name: 'Entertainment' })).toBeSelected();
    expect(screen.getByRole('radio', { name: 'Music' })).toBeSelected();
  });

  it('offers payment methods used by other subscriptions', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, defaults)}
        categories={[{ name: 'Video', subcategories: [] }]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
        paymentMethods={['Visa 1111', 'Mir 2222']}
      />,
    );

    await fireEvent.press(screen.getByLabelText('Use Mir 2222'));
    expect(screen.getByLabelText('Payment method').props.value).toBe('Mir 2222');
  });

  it('fills in a plan price from the chosen price list', async () => {
    await render(
      <SubscriptionForm
        title="New subscription"
        initialValues={initialFormValues(null, { ...defaults, currency: 'RUB' })}
        categories={[{ name: 'Video', subcategories: [] }]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
        priceLocation={{ country: 'RU', currency: 'RUB' }}
      />,
    );

    await fireEvent.changeText(screen.getByLabelText('Name'), 'iCloud+');
    await fireEvent.press(screen.getByLabelText('Use 200 GB · 149 RUB/month'));
    expect(screen.getByLabelText('Plan (optional)').props.value).toBe('200 GB');
    expect(screen.getByLabelText('Price').props.value).toBe('149');
    expect(screen.getByText('Price (RUB)')).toBeTruthy();
  });
});
