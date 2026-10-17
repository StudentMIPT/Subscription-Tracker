/**
 * Approximate prices of popular plans, for one-tap filling in the form. Each plan is keyed by the
 * currency of the country the price is for (USD → United States, EUR → Germany, GBP → United
 * Kingdom, RUB → Russia, KZT → Kazakhstan, TRY → Turkey, GEL → Georgia, AMD → Armenia, AED →
 * United Arab Emirates); `currency` is what that country is actually charged, which can differ.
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
        USD: { price: '8.99', currency: 'USD' },
        EUR: { price: '6.99', currency: 'EUR' },
        GBP: { price: '7.99', currency: 'GBP' },
      },
    },
    {
      plan: 'Basic',
      billing: 'month',
      prices: {
        KZT: { price: '7.99', currency: 'EUR' },
        TRY: { price: '259.99', currency: 'TRY' },
        GEL: { price: '9.39', currency: 'EUR' },
        AMD: { price: '7.99', currency: 'EUR' },
        AED: { price: '35', currency: 'AED' },
      },
    },
    {
      plan: 'Standard',
      billing: 'month',
      prices: {
        USD: { price: '19.99', currency: 'USD' },
        EUR: { price: '15.99', currency: 'EUR' },
        GBP: { price: '13.99', currency: 'GBP' },
        KZT: { price: '9.99', currency: 'EUR' },
        TRY: { price: '389.99', currency: 'TRY' },
        GEL: { price: '11.79', currency: 'EUR' },
        AMD: { price: '9.99', currency: 'EUR' },
        AED: { price: '49', currency: 'AED' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        USD: { price: '26.99', currency: 'USD' },
        EUR: { price: '21.99', currency: 'EUR' },
        GBP: { price: '20.99', currency: 'GBP' },
        KZT: { price: '11.99', currency: 'EUR' },
        TRY: { price: '499.99', currency: 'TRY' },
        GEL: { price: '13.99', currency: 'EUR' },
        AMD: { price: '11.99', currency: 'EUR' },
        AED: { price: '71', currency: 'AED' },
      },
    },
  ],
  'YouTube Premium': [
    {
      plan: 'Individual',
      billing: 'month',
      prices: {
        USD: { price: '15.99', currency: 'USD' },
        EUR: { price: '14.99', currency: 'EUR' },
        TRY: { price: '119.99', currency: 'TRY' },
      },
    },
    {
      plan: 'Individual (annual)',
      billing: 'year',
      prices: { USD: { price: '159.99', currency: 'USD' } },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        USD: { price: '26.99', currency: 'USD' },
        EUR: { price: '27.99', currency: 'EUR' },
        TRY: { price: '239.99', currency: 'TRY' },
      },
    },
    {
      plan: 'Student',
      billing: 'month',
      prices: {
        USD: { price: '8.99', currency: 'USD' },
        EUR: { price: '8.99', currency: 'EUR' },
        TRY: { price: '79.99', currency: 'TRY' },
      },
    },
    {
      plan: 'Premium Lite',
      billing: 'month',
      prices: {
        USD: { price: '8.99', currency: 'USD' },
        EUR: { price: '7.99', currency: 'EUR' },
        TRY: { price: '79.99', currency: 'TRY' },
      },
    },
  ],
  Spotify: [
    {
      plan: 'Premium Individual',
      billing: 'month',
      prices: {
        USD: { price: '12.99', currency: 'USD' },
        EUR: { price: '12.99', currency: 'EUR' },
        GBP: { price: '12.99', currency: 'GBP' },
        KZT: { price: '4.99', currency: 'USD' },
        TRY: { price: '115', currency: 'TRY' },
        GEL: { price: '5.49', currency: 'USD' },
        AMD: { price: '5.49', currency: 'USD' },
        AED: { price: '23.99', currency: 'AED' },
      },
    },
    {
      plan: 'Premium Duo',
      billing: 'month',
      prices: {
        USD: { price: '18.99', currency: 'USD' },
        EUR: { price: '17.99', currency: 'EUR' },
        GBP: { price: '17.99', currency: 'GBP' },
        KZT: { price: '6.49', currency: 'USD' },
        TRY: { price: '159', currency: 'TRY' },
        GEL: { price: '7.49', currency: 'USD' },
        AMD: { price: '7.49', currency: 'USD' },
      },
    },
    {
      plan: 'Premium Family',
      billing: 'month',
      prices: {
        USD: { price: '21.99', currency: 'USD' },
        EUR: { price: '21.99', currency: 'EUR' },
        GBP: { price: '21.99', currency: 'GBP' },
        KZT: { price: '7.99', currency: 'USD' },
        TRY: { price: '199', currency: 'TRY' },
        GEL: { price: '9.49', currency: 'USD' },
        AMD: { price: '9.49', currency: 'USD' },
        AED: { price: '59.99', currency: 'AED' },
      },
    },
    {
      plan: 'Premium Student',
      billing: 'month',
      prices: {
        USD: { price: '6.99', currency: 'USD' },
        EUR: { price: '6.99', currency: 'EUR' },
        GBP: { price: '5.99', currency: 'GBP' },
        KZT: { price: '2.49', currency: 'USD' },
        TRY: { price: '60', currency: 'TRY' },
        GEL: { price: '2.99', currency: 'USD' },
        AMD: { price: '2.99', currency: 'USD' },
        AED: { price: '12.99', currency: 'AED' },
      },
    },
  ],
  'Apple Music': [
    {
      plan: 'Individual',
      billing: 'month',
      prices: {
        USD: { price: '11.99', currency: 'USD' },
        EUR: { price: '11.99', currency: 'EUR' },
        GBP: { price: '11.99', currency: 'GBP' },
        KZT: { price: '1990', currency: 'KZT' },
        TRY: { price: '89.99', currency: 'TRY' },
        AED: { price: '23.99', currency: 'AED' },
      },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        USD: { price: '19.99', currency: 'USD' },
        EUR: { price: '19.99', currency: 'EUR' },
        GBP: { price: '19.99', currency: 'GBP' },
        KZT: { price: '3290', currency: 'KZT' },
        TRY: { price: '149.99', currency: 'TRY' },
        AED: { price: '39.99', currency: 'AED' },
      },
    },
    {
      plan: 'Student',
      billing: 'month',
      prices: {
        USD: { price: '6.99', currency: 'USD' },
        KZT: { price: '990', currency: 'KZT' },
        TRY: { price: '49.99', currency: 'TRY' },
        AED: { price: '12.99', currency: 'AED' },
      },
    },
  ],
  'Apple TV+': [
    {
      plan: 'Monthly',
      billing: 'month',
      prices: {
        USD: { price: '14.99', currency: 'USD' },
        EUR: { price: '9.99', currency: 'EUR' },
        GBP: { price: '9.99', currency: 'GBP' },
      },
    },
  ],
  'Apple One': [
    {
      plan: 'Individual',
      billing: 'month',
      prices: {
        USD: { price: '21.95', currency: 'USD' },
        EUR: { price: '19.95', currency: 'EUR' },
        GBP: { price: '18.95', currency: 'GBP' },
      },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        USD: { price: '27.95', currency: 'USD' },
        EUR: { price: '25.95', currency: 'EUR' },
        GBP: { price: '24.95', currency: 'GBP' },
      },
    },
    {
      plan: 'Premier',
      billing: 'month',
      prices: {
        USD: { price: '39.95', currency: 'USD' },
        EUR: { price: '34.95', currency: 'EUR' },
        GBP: { price: '36.95', currency: 'GBP' },
      },
    },
  ],
  'iCloud+': [
    {
      plan: '50 GB',
      billing: 'month',
      prices: {
        USD: { price: '0.99', currency: 'USD' },
        EUR: { price: '0.99', currency: 'EUR' },
        GBP: { price: '0.99', currency: 'GBP' },
        RUB: { price: '59', currency: 'RUB' },
        KZT: { price: '499', currency: 'KZT' },
        TRY: { price: '49.99', currency: 'TRY' },
        GEL: { price: '0.99', currency: 'USD' },
        AMD: { price: '1.19', currency: 'USD' },
        AED: { price: '3.99', currency: 'AED' },
      },
    },
    {
      plan: '200 GB',
      billing: 'month',
      prices: {
        USD: { price: '2.99', currency: 'USD' },
        EUR: { price: '2.99', currency: 'EUR' },
        GBP: { price: '2.99', currency: 'GBP' },
        RUB: { price: '149', currency: 'RUB' },
        KZT: { price: '1490', currency: 'KZT' },
        TRY: { price: '169.99', currency: 'TRY' },
        GEL: { price: '3.49', currency: 'USD' },
        AMD: { price: '3.49', currency: 'USD' },
        AED: { price: '11.99', currency: 'AED' },
      },
    },
    {
      plan: '2 TB',
      billing: 'month',
      prices: {
        USD: { price: '9.99', currency: 'USD' },
        EUR: { price: '9.99', currency: 'EUR' },
        GBP: { price: '8.99', currency: 'GBP' },
        RUB: { price: '599', currency: 'RUB' },
        KZT: { price: '4990', currency: 'KZT' },
        TRY: { price: '549.99', currency: 'TRY' },
        GEL: { price: '11.99', currency: 'USD' },
        AMD: { price: '11.99', currency: 'USD' },
        AED: { price: '39.99', currency: 'AED' },
      },
    },
    {
      plan: '6 TB',
      billing: 'month',
      prices: {
        USD: { price: '29.99', currency: 'USD' },
        EUR: { price: '29.99', currency: 'EUR' },
        GBP: { price: '26.99', currency: 'GBP' },
        RUB: { price: '3490', currency: 'RUB' },
        KZT: { price: '14990', currency: 'KZT' },
        TRY: { price: '1699.99', currency: 'TRY' },
        GEL: { price: '34.99', currency: 'USD' },
        AMD: { price: '34.99', currency: 'USD' },
        AED: { price: '119.99', currency: 'AED' },
      },
    },
  ],
  'Disney+': [
    {
      plan: 'Standard with ads',
      billing: 'month',
      prices: {
        USD: { price: '12.49', currency: 'USD' },
        EUR: { price: '6.99', currency: 'EUR' },
        GBP: { price: '5.99', currency: 'GBP' },
        TRY: { price: '249.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Standard (no ads)',
      billing: 'month',
      prices: {
        EUR: { price: '10.99', currency: 'EUR' },
        GBP: { price: '9.99', currency: 'GBP' },
        TRY: { price: '449.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        USD: { price: '21.49', currency: 'USD' },
        EUR: { price: '15.99', currency: 'EUR' },
        GBP: { price: '14.99', currency: 'GBP' },
      },
    },
    {
      plan: 'Premium (annual)',
      billing: 'year',
      prices: {
        USD: { price: '214.99', currency: 'USD' },
        EUR: { price: '159.90', currency: 'EUR' },
        GBP: { price: '149.90', currency: 'GBP' },
        TRY: { price: '3499', currency: 'TRY' },
      },
    },
  ],
  'Amazon Prime': [
    {
      plan: 'Prime (monthly)',
      billing: 'month',
      prices: {
        USD: { price: '14.99', currency: 'USD' },
        EUR: { price: '8.99', currency: 'EUR' },
        GBP: { price: '8.99', currency: 'GBP' },
        TRY: { price: '69.90', currency: 'TRY' },
        AED: { price: '16', currency: 'AED' },
      },
    },
    {
      plan: 'Prime (annual)',
      billing: 'year',
      prices: {
        USD: { price: '139', currency: 'USD' },
        EUR: { price: '89.90', currency: 'EUR' },
        GBP: { price: '95', currency: 'GBP' },
        AED: { price: '140', currency: 'AED' },
      },
    },
  ],
  Max: [
    {
      plan: 'Basic with ads',
      billing: 'month',
      prices: {
        USD: { price: '10.99', currency: 'USD' },
        EUR: { price: '5.99', currency: 'EUR' },
        GBP: { price: '4.99', currency: 'GBP' },
      },
    },
    {
      plan: 'Standard',
      billing: 'month',
      prices: {
        USD: { price: '18.49', currency: 'USD' },
        EUR: { price: '11.99', currency: 'EUR' },
        GBP: { price: '9.99', currency: 'GBP' },
        TRY: { price: '229.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        USD: { price: '22.99', currency: 'USD' },
        EUR: { price: '16.99', currency: 'EUR' },
        GBP: { price: '14.99', currency: 'GBP' },
        TRY: { price: '299.90', currency: 'TRY' },
      },
    },
    {
      plan: 'Standard (annual)',
      billing: 'year',
      prices: {
        USD: { price: '184.99', currency: 'USD' },
        TRY: { price: '2299', currency: 'TRY' },
      },
    },
  ],
  'Google One': [
    { plan: 'Basic 100 GB', billing: 'month', prices: { USD: { price: '1.99', currency: 'USD' } } },
    {
      plan: 'Google AI Plus 2 TB',
      billing: 'month',
      prices: { USD: { price: '9.99', currency: 'USD' } },
    },
    {
      plan: 'Google AI Pro 5 TB',
      billing: 'month',
      prices: { USD: { price: '19.99', currency: 'USD' } },
    },
  ],
  'Microsoft 365': [
    {
      plan: 'Personal',
      billing: 'month',
      prices: {
        USD: { price: '9.99', currency: 'USD' },
        EUR: { price: '10', currency: 'EUR' },
        GBP: { price: '8.49', currency: 'GBP' },
        TRY: { price: '329.99', currency: 'TRY' },
        AED: { price: '9.99', currency: 'USD' },
      },
    },
    {
      plan: 'Personal',
      billing: 'year',
      prices: {
        USD: { price: '99.99', currency: 'USD' },
        EUR: { price: '99', currency: 'EUR' },
        GBP: { price: '84.99', currency: 'GBP' },
        TRY: { price: '3299.99', currency: 'TRY' },
        AED: { price: '99.99', currency: 'USD' },
      },
    },
    {
      plan: 'Family',
      billing: 'month',
      prices: {
        USD: { price: '12.99', currency: 'USD' },
        EUR: { price: '13', currency: 'EUR' },
        GBP: { price: '10.49', currency: 'GBP' },
        TRY: { price: '409.99', currency: 'TRY' },
        AED: { price: '13.99', currency: 'USD' },
      },
    },
    {
      plan: 'Family',
      billing: 'year',
      prices: {
        USD: { price: '129.99', currency: 'USD' },
        EUR: { price: '129', currency: 'EUR' },
        GBP: { price: '104.99', currency: 'GBP' },
        TRY: { price: '4099.99', currency: 'TRY' },
        AED: { price: '139.99', currency: 'USD' },
      },
    },
    {
      plan: 'Premium',
      billing: 'month',
      prices: {
        USD: { price: '19.99', currency: 'USD' },
        EUR: { price: '22', currency: 'EUR' },
        GBP: { price: '18.99', currency: 'GBP' },
        TRY: { price: '719.99', currency: 'TRY' },
        AED: { price: '20.99', currency: 'USD' },
      },
    },
  ],
  ChatGPT: [
    {
      plan: 'Go',
      billing: 'month',
      prices: { USD: { price: '8', currency: 'USD' }, EUR: { price: '7.99', currency: 'EUR' } },
    },
    {
      plan: 'Plus',
      billing: 'month',
      prices: { USD: { price: '20', currency: 'USD' }, EUR: { price: '22.99', currency: 'EUR' } },
    },
    {
      plan: 'Pro',
      billing: 'month',
      prices: { USD: { price: '200', currency: 'USD' }, EUR: { price: '229', currency: 'EUR' } },
    },
  ],
  Claude: [
    { plan: 'Pro', billing: 'month', prices: { USD: { price: '20', currency: 'USD' } } },
    { plan: 'Pro', billing: 'year', prices: { USD: { price: '200', currency: 'USD' } } },
    { plan: 'Max', billing: 'month', prices: { USD: { price: '100', currency: 'USD' } } },
  ],
  'Adobe Creative Cloud': [
    {
      plan: 'Creative Cloud Pro (annual, billed monthly)',
      billing: 'month',
      prices: { USD: { price: '69.99', currency: 'USD' } },
    },
    {
      plan: 'Photography (annual, billed monthly)',
      billing: 'month',
      prices: { USD: { price: '19.99', currency: 'USD' } },
    },
    {
      plan: 'Photoshop (annual, billed monthly)',
      billing: 'month',
      prices: { USD: { price: '22.99', currency: 'USD' } },
    },
  ],
  Dropbox: [
    { plan: 'Plus', billing: 'month', prices: { USD: { price: '9.99', currency: 'USD' } } },
  ],
  Duolingo: [
    { plan: 'Super', billing: 'month', prices: { USD: { price: '12.99', currency: 'USD' } } },
    { plan: 'Super', billing: 'year', prices: { USD: { price: '83.99', currency: 'USD' } } },
    {
      plan: 'Super Family',
      billing: 'year',
      prices: { USD: { price: '119.99', currency: 'USD' } },
    },
  ],
  'Telegram Premium': [
    { plan: 'Premium', billing: 'month', prices: { USD: { price: '4.99', currency: 'USD' } } },
  ],
  'Yandex Plus': [
    {
      plan: 'Plus',
      billing: 'month',
      prices: { RUB: { price: '449', currency: 'RUB' }, KZT: { price: '2499', currency: 'KZT' } },
    },
    {
      plan: 'Plus',
      billing: 'year',
      prices: { RUB: { price: '4490', currency: 'RUB' }, KZT: { price: '24990', currency: 'KZT' } },
    },
  ],
  Notion: [
    {
      plan: 'Plus (per member)',
      billing: 'month',
      prices: { USD: { price: '10', currency: 'USD' } },
    },
    {
      plan: 'Business (per member)',
      billing: 'month',
      prices: { USD: { price: '20', currency: 'USD' } },
    },
  ],
};
