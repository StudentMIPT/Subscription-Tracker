/** Saved payment methods: types and display. No React or database code here. */

/**
 * How a subscription is paid. A mobile wallet (Apple Pay, Google Pay) pays with a card stored in
 * it; an e-wallet (PayPal, YooMoney…) holds its own balance or account; app store billing is
 * charged through an Apple or Google account.
 */
export type PaymentMethodType =
  | 'card'
  | 'mobileWallet'
  | 'eWallet'
  | 'appStore'
  | 'bankAccount'
  | 'phoneBalance'
  | 'cash'
  | 'other';

export const PAYMENT_METHOD_TYPES: PaymentMethodType[] = [
  'card',
  'mobileWallet',
  'eWallet',
  'appStore',
  'bankAccount',
  'phoneBalance',
  'cash',
  'other',
];

export type PaymentMethod = {
  id: number;
  /** What subscriptions show and store, such as "Tinkoff Black". Unique. */
  name: string;
  type: PaymentMethodType;
  bank: string;
  /** Country the card or account is from, as typed. Used to group spending later. */
  country: string;
  /** Last 4 digits of a card, or empty. */
  last4: string;
  /** Inactive methods stay on old subscriptions but are not suggested. */
  active: boolean;
};

export type PaymentMethodInput = Omit<PaymentMethod, 'id'>;

/** "Tinkoff · Russia · •• 1234", leaving out what isn't set. */
export function describePaymentMethod(method: PaymentMethod, typeLabel: string): string {
  return [typeLabel, method.bank, method.country, method.last4 ? `•• ${method.last4}` : '']
    .filter(Boolean)
    .join(' · ');
}

/** Distinct countries already entered, A to Z, for suggestions. */
export function knownCountries(methods: PaymentMethod[]): string[] {
  return [...new Set(methods.map((m) => m.country.trim()).filter(Boolean))].sort();
}
