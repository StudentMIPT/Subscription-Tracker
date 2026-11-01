/** The phone's region from its language and region settings. Needs no permission. */
import { getLocales } from 'expo-localization';

import { CURRENCIES } from '@/constants/currency';

export type DeviceRegion = {
  /** ISO region code, like "GE", or null when the phone doesn't say. */
  country: string | null;
  /** The region's currency if the app knows it, like "GEL". */
  currency: string | null;
};

export function deviceRegion(): DeviceRegion {
  const locale = getLocales()[0];
  const currency = locale?.currencyCode?.toUpperCase() ?? null;
  return {
    country: locale?.regionCode?.toUpperCase() ?? null,
    currency: currency && CURRENCIES.includes(currency) ? currency : null,
  };
}
