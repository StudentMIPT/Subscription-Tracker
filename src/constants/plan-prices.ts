/**
 * Approximate prices of popular plans, for one-tap filling in the form. Each price is keyed by the
 * country it is for (ISO region code: US, DE, GB, RU, KZ, TR, GE, AM, AE); `currency` is what that
 * country is actually charged, which can differ from its own currency.
 * Collected from official pricing pages, app stores and news of price changes in October 2026.
 */
export type ServicePlan = {
  plan: string;
  billing: 'month' | 'year';
  prices: Record<string, { price: string; currency: string }>;
};

export const PLAN_PRICES_AS_OF = 'October 2026';

export const PLAN_PRICES: Record<string, ServicePlan[]> = {
  Netflix: [
    {
      plan: 'Standard with ads',
      billing: 'month',
      prices: {
        US: { price: '8.99', currency: 'USD' },
        DE: { price: '6.99', currency: 'EUR' },
        GB: { price: '7.99', currency: 'GBP' },
      },
    },
    {
      plan: 'Basic',
      billing: 'month',
      prices: {
        KZ: { price: '7.99', currency: 'EUR' },
        TR: { price: '259.99', currency: 'TRY' },
        GE: { price: '9.39', currency: 'EUR' },
        AM: { price: '7.99', currency: 'EUR' },
        AE: { price: '35', currency: 'AED' },
      },
    },
    {
      plan: 'Standard',
      billing: 'month',
      prices: {
        US: { price: '19.99', currency: 'USD' },
        DE: { price: '15.99', currency: 'EUR' },
        GB: { price: '13.99', currency: 'GBP' },
        KZ: { price: '9.99', currency: 'EUR' },
        TR: { price: '389.99', currency: 'TRY' },
        GE: { price: '11.79', currency: 'EUR' },
        AM: { price: '9.99', currency: 'EUR' },
        AE: { price: '49', currency: 'AED' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        US: { price: '26.99', currency: 'USD' },
        DE: { price: '21.99', currency: 'EUR' },
        GB: { price: '20.99', currency: 'GBP' },
        KZ: { price: '11.99', currency: 'EUR' },
        TR: { price: '499.99', currency: 'TRY' },
        GE: { price: '13.99', currency: 'EUR' },
        AM: { price: '11.99', currency: 'EUR' },
        AE: { price: '71', currency: 'AED' },
      },
    },
  ],
  'YouTube Premium': [
    {
      plan: 'Individual',
      billing: 'month',
      prices: {
        US: { price: '15.99', currency: 'USD' },
        DE: { price: '14.99', currency: 'EUR' },
        TR: { price: '119.99', currency: 'TRY' },
      },
    },
    {
      plan: 'Individual (annual)',
      billing: 'year',
      prices: { US: { price: '159.99', currency: 'USD' } },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        US: { price: '26.99', currency: 'USD' },
        DE: { price: '27.99', currency: 'EUR' },
        TR: { price: '239.99', currency: 'TRY' },
      },
    },
    {
      plan: 'Student',
      billing: 'month',
      prices: {
        US: { price: '8.99', currency: 'USD' },
        DE: { price: '8.99', currency: 'EUR' },
        TR: { price: '79.99', currency: 'TRY' },
      },
    },
    {
      plan: 'Premium Lite',
      billing: 'month',
      prices: {
        US: { price: '8.99', currency: 'USD' },
        DE: { price: '7.99', currency: 'EUR' },
        TR: { price: '79.99', currency: 'TRY' },
      },
    },
  ],
  Spotify: [
    {
      plan: 'Premium Individual',
      billing: 'month',
      prices: {
        US: { price: '12.99', currency: 'USD' },
        DE: { price: '12.99', currency: 'EUR' },
        GB: { price: '12.99', currency: 'GBP' },
        KZ: { price: '4.99', currency: 'USD' },
        TR: { price: '115', currency: 'TRY' },
        GE: { price: '5.49', currency: 'USD' },
        AM: { price: '5.49', currency: 'USD' },
        AE: { price: '23.99', currency: 'AED' },
      },
    },
    {
      plan: 'Premium Duo',
      billing: 'month',
      prices: {
        US: { price: '18.99', currency: 'USD' },
        DE: { price: '17.99', currency: 'EUR' },
        GB: { price: '17.99', currency: 'GBP' },
        KZ: { price: '6.49', currency: 'USD' },
        TR: { price: '159', currency: 'TRY' },
        GE: { price: '7.49', currency: 'USD' },
        AM: { price: '7.49', currency: 'USD' },
      },
    },
    {
      plan: 'Premium Family',
      billing: 'month',
      prices: {
        US: { price: '21.99', currency: 'USD' },
        DE: { price: '21.99', currency: 'EUR' },
        GB: { price: '21.99', currency: 'GBP' },
        KZ: { price: '7.99', currency: 'USD' },
        TR: { price: '199', currency: 'TRY' },
        GE: { price: '9.49', currency: 'USD' },
        AM: { price: '9.49', currency: 'USD' },
        AE: { price: '59.99', currency: 'AED' },
      },
    },
    {
      plan: 'Premium Student',
      billing: 'month',
      prices: {
        US: { price: '6.99', currency: 'USD' },
        DE: { price: '6.99', currency: 'EUR' },
        GB: { price: '5.99', currency: 'GBP' },
        KZ: { price: '2.49', currency: 'USD' },
        TR: { price: '60', currency: 'TRY' },
        GE: { price: '2.99', currency: 'USD' },
        AM: { price: '2.99', currency: 'USD' },
        AE: { price: '12.99', currency: 'AED' },
      },
    },
  ],
  'Apple Music': [
    {
      plan: 'Individual',
      billing: 'month',
      prices: {
        US: { price: '11.99', currency: 'USD' },
        DE: { price: '11.99', currency: 'EUR' },
        GB: { price: '11.99', currency: 'GBP' },
        KZ: { price: '1990', currency: 'KZT' },
        TR: { price: '89.99', currency: 'TRY' },
        AE: { price: '23.99', currency: 'AED' },
      },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        US: { price: '19.99', currency: 'USD' },
        DE: { price: '19.99', currency: 'EUR' },
        GB: { price: '19.99', currency: 'GBP' },
        KZ: { price: '3290', currency: 'KZT' },
        TR: { price: '149.99', currency: 'TRY' },
        AE: { price: '39.99', currency: 'AED' },
      },
    },
    {
      plan: 'Student',
      billing: 'month',
      prices: {
        US: { price: '6.99', currency: 'USD' },
        KZ: { price: '990', currency: 'KZT' },
        TR: { price: '49.99', currency: 'TRY' },
        AE: { price: '12.99', currency: 'AED' },
      },
    },
  ],
  'Apple TV+': [
    {
      plan: 'Monthly',
      billing: 'month',
      prices: {
        US: { price: '14.99', currency: 'USD' },
        DE: { price: '9.99', currency: 'EUR' },
        GB: { price: '9.99', currency: 'GBP' },
      },
    },
  ],
  'Apple One': [
    {
      plan: 'Individual',
      billing: 'month',
      prices: {
        US: { price: '21.95', currency: 'USD' },
        DE: { price: '19.95', currency: 'EUR' },
        GB: { price: '18.95', currency: 'GBP' },
      },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        US: { price: '27.95', currency: 'USD' },
        DE: { price: '25.95', currency: 'EUR' },
        GB: { price: '24.95', currency: 'GBP' },
      },
    },
    {
      plan: 'Premier',
      billing: 'month',
      prices: {
        US: { price: '39.95', currency: 'USD' },
        DE: { price: '34.95', currency: 'EUR' },
        GB: { price: '36.95', currency: 'GBP' },
      },
    },
  ],
  'iCloud+': [
    {
      plan: '50 GB',
      billing: 'month',
      prices: {
        US: { price: '0.99', currency: 'USD' },
        DE: { price: '0.99', currency: 'EUR' },
        GB: { price: '0.99', currency: 'GBP' },
        RU: { price: '59', currency: 'RUB' },
        KZ: { price: '499', currency: 'KZT' },
        TR: { price: '49.99', currency: 'TRY' },
        GE: { price: '0.99', currency: 'USD' },
        AM: { price: '1.19', currency: 'USD' },
        AE: { price: '3.99', currency: 'AED' },
      },
    },
    {
      plan: '200 GB',
      billing: 'month',
      prices: {
        US: { price: '2.99', currency: 'USD' },
        DE: { price: '2.99', currency: 'EUR' },
        GB: { price: '2.99', currency: 'GBP' },
        RU: { price: '149', currency: 'RUB' },
        KZ: { price: '1490', currency: 'KZT' },
        TR: { price: '169.99', currency: 'TRY' },
        GE: { price: '3.49', currency: 'USD' },
        AM: { price: '3.49', currency: 'USD' },
        AE: { price: '11.99', currency: 'AED' },
      },
    },
    {
      plan: '2 TB',
      billing: 'month',
      prices: {
        US: { price: '9.99', currency: 'USD' },
        DE: { price: '9.99', currency: 'EUR' },
        GB: { price: '8.99', currency: 'GBP' },
        RU: { price: '599', currency: 'RUB' },
        KZ: { price: '4990', currency: 'KZT' },
        TR: { price: '549.99', currency: 'TRY' },
        GE: { price: '11.99', currency: 'USD' },
        AM: { price: '11.99', currency: 'USD' },
        AE: { price: '39.99', currency: 'AED' },
      },
    },
    {
      plan: '6 TB',
      billing: 'month',
      prices: {
        US: { price: '29.99', currency: 'USD' },
        DE: { price: '29.99', currency: 'EUR' },
        GB: { price: '26.99', currency: 'GBP' },
        RU: { price: '3490', currency: 'RUB' },
        KZ: { price: '14990', currency: 'KZT' },
        TR: { price: '1699.99', currency: 'TRY' },
        GE: { price: '34.99', currency: 'USD' },
        AM: { price: '34.99', currency: 'USD' },
        AE: { price: '119.99', currency: 'AED' },
      },
    },
  ],
  'Disney+': [
    {
      plan: 'Standard with ads',
      billing: 'month',
      prices: {
        US: { price: '12.49', currency: 'USD' },
        DE: { price: '6.99', currency: 'EUR' },
        GB: { price: '5.99', currency: 'GBP' },
        TR: { price: '249.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Standard (no ads)',
      billing: 'month',
      prices: {
        DE: { price: '10.99', currency: 'EUR' },
        GB: { price: '9.99', currency: 'GBP' },
        TR: { price: '449.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        US: { price: '21.49', currency: 'USD' },
        DE: { price: '15.99', currency: 'EUR' },
        GB: { price: '14.99', currency: 'GBP' },
      },
    },
    {
      plan: 'Premium (annual)',
      billing: 'year',
      prices: {
        US: { price: '214.99', currency: 'USD' },
        DE: { price: '159.90', currency: 'EUR' },
        GB: { price: '149.90', currency: 'GBP' },
        TR: { price: '3499', currency: 'TRY' },
      },
    },
  ],
  'Amazon Prime': [
    {
      plan: 'Prime (monthly)',
      billing: 'month',
      prices: {
        US: { price: '14.99', currency: 'USD' },
        DE: { price: '8.99', currency: 'EUR' },
        GB: { price: '8.99', currency: 'GBP' },
        TR: { price: '69.90', currency: 'TRY' },
        AE: { price: '16', currency: 'AED' },
      },
    },
    {
      plan: 'Prime (annual)',
      billing: 'year',
      prices: {
        US: { price: '139', currency: 'USD' },
        DE: { price: '89.90', currency: 'EUR' },
        GB: { price: '95', currency: 'GBP' },
        AE: { price: '140', currency: 'AED' },
      },
    },
  ],
  Max: [
    {
      plan: 'Basic with ads',
      billing: 'month',
      prices: {
        US: { price: '10.99', currency: 'USD' },
        DE: { price: '5.99', currency: 'EUR' },
        GB: { price: '4.99', currency: 'GBP' },
      },
    },
    {
      plan: 'Standard',
      billing: 'month',
      prices: {
        US: { price: '18.49', currency: 'USD' },
        DE: { price: '11.99', currency: 'EUR' },
        GB: { price: '9.99', currency: 'GBP' },
        TR: { price: '229.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        US: { price: '22.99', currency: 'USD' },
        DE: { price: '16.99', currency: 'EUR' },
        GB: { price: '14.99', currency: 'GBP' },
        TR: { price: '299.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Standard (annual)',
      billing: 'year',
      prices: {
        US: { price: '184.99', currency: 'USD' },
        TR: { price: '2299', currency: 'TRY' },
      },
    },
  ],
  'Google One': [
    { plan: 'Basic 100 GB', billing: 'month', prices: { US: { price: '1.99', currency: 'USD' } } },
    {
      plan: 'Google AI Plus 2 TB',
      billing: 'month',
      prices: { US: { price: '9.99', currency: 'USD' } },
    },
    {
      plan: 'Google AI Pro 5 TB',
      billing: 'month',
      prices: { US: { price: '19.99', currency: 'USD' } },
    },
  ],
  'Microsoft 365': [
    {
      plan: 'Personal',
      billing: 'month',
      prices: {
        US: { price: '9.99', currency: 'USD' },
        DE: { price: '10', currency: 'EUR' },
        GB: { price: '8.49', currency: 'GBP' },
        TR: { price: '329.99', currency: 'TRY' },
        AE: { price: '9.99', currency: 'USD' },
      },
    },
    {
      plan: 'Personal',
      billing: 'year',
      prices: {
        US: { price: '99.99', currency: 'USD' },
        DE: { price: '99', currency: 'EUR' },
        GB: { price: '84.99', currency: 'GBP' },
        TR: { price: '3299.99', currency: 'TRY' },
        AE: { price: '99.99', currency: 'USD' },
      },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        US: { price: '12.99', currency: 'USD' },
        DE: { price: '13', currency: 'EUR' },
        GB: { price: '10.49', currency: 'GBP' },
        TR: { price: '409.99', currency: 'TRY' },
        AE: { price: '13.99', currency: 'USD' },
      },
    },
    {
      plan: 'Family',
      billing: 'year',
      prices: {
        US: { price: '129.99', currency: 'USD' },
        DE: { price: '129', currency: 'EUR' },
        GB: { price: '104.99', currency: 'GBP' },
        TR: { price: '4099.99', currency: 'TRY' },
        AE: { price: '139.99', currency: 'USD' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        US: { price: '19.99', currency: 'USD' },
        DE: { price: '22', currency: 'EUR' },
        GB: { price: '18.99', currency: 'GBP' },
        TR: { price: '719.99', currency: 'TRY' },
        AE: { price: '20.99', currency: 'USD' },
      },
    },
  ],
  ChatGPT: [
    {
      plan: 'Go',
      billing: 'month',
      prices: { US: { price: '8', currency: 'USD' }, DE: { price: '7.99', currency: 'EUR' } },
    },
    {
      plan: 'Plus',
      billing: 'month',
      prices: { US: { price: '20', currency: 'USD' }, DE: { price: '22.99', currency: 'EUR' } },
    },
    {
      plan: 'Pro',
      billing: 'month',
      prices: { US: { price: '200', currency: 'USD' }, DE: { price: '229', currency: 'EUR' } },
    },
  ],
  Claude: [
    { plan: 'Pro', billing: 'month', prices: { US: { price: '20', currency: 'USD' } } },
    { plan: 'Pro', billing: 'year', prices: { US: { price: '200', currency: 'USD' } } },
    { plan: 'Max', billing: 'month', prices: { US: { price: '100', currency: 'USD' } } },
  ],
  'Adobe Creative Cloud': [
    {
      plan: 'Creative Cloud Pro (annual, billed monthly)',
      billing: 'month',
      prices: { US: { price: '69.99', currency: 'USD' } },
    },
    {
      plan: 'Photography (annual, billed monthly)',
      billing: 'month',
      prices: { US: { price: '19.99', currency: 'USD' } },
    },
    {
      plan: 'Photoshop (annual, billed monthly)',
      billing: 'month',
      prices: { US: { price: '22.99', currency: 'USD' } },
    },
  ],
  Dropbox: [{ plan: 'Plus', billing: 'month', prices: { US: { price: '9.99', currency: 'USD' } } }],
  Duolingo: [
    { plan: 'Super', billing: 'month', prices: { US: { price: '12.99', currency: 'USD' } } },
    { plan: 'Super', billing: 'year', prices: { US: { price: '83.99', currency: 'USD' } } },
    {
      plan: 'Super Family',
      billing: 'year',
      prices: { US: { price: '119.99', currency: 'USD' } },
    },
  ],
  'Telegram Premium': [
    { plan: 'Premium', billing: 'month', prices: { US: { price: '4.99', currency: 'USD' } } },
  ],
  'Yandex Plus': [
    {
      plan: 'Plus',
      billing: 'month',
      prices: { RU: { price: '449', currency: 'RUB' }, KZ: { price: '2499', currency: 'KZT' } },
    },
    {
      plan: 'Plus',
      billing: 'year',
      prices: { RU: { price: '4490', currency: 'RUB' }, KZ: { price: '24990', currency: 'KZT' } },
    },
  ],
  Notion: [
    {
      plan: 'Plus (per member)',
      billing: 'month',
      prices: { US: { price: '10', currency: 'USD' } },
    },
    {
      plan: 'Business (per member)',
      billing: 'month',
      prices: { US: { price: '20', currency: 'USD' } },
    },
  ],
};
