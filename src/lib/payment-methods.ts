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
  /** The month a card expires, `YYYY-MM`, or empty. It works through the end of that month. */
  expires: string;
  /** Inactive methods stay on old subscriptions but are not suggested. */
  active: boolean;
};

export type PaymentMethodInput = Omit<PaymentMethod, 'id'>;

/** "Tinkoff · Russia · •• 1234 · 03/27", leaving out what isn't set. */
export function describePaymentMethod(method: PaymentMethod, typeLabel: string): string {
  return [
    typeLabel,
    method.bank,
    method.country,
    method.last4 ? `•• ${method.last4}` : '',
    method.expires ? formatExpiry(method.expires) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** "2027-03" as printed on a card: "03/27". */
export function formatExpiry(expires: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(expires);
  return match ? `${match[2]}/${match[1].slice(2)}` : expires;
}

/**
 * Reads an expiry as typed: "03/27", "3/27", "03/2027" or "0327". Returns `YYYY-MM`, empty for
 * empty text, or null when it can't be read.
 */
export function parseExpiry(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const match = /^(\d{1,2})\s*[/.\-]?\s*(\d{2}|\d{4})$/.exec(trimmed);
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  const year = match[2].length === 2 ? 2000 + Number(match[2]) : Number(match[2]);
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** The first day after a card stops working: the 1st of the month after its expiry month. */
export function expiryEnd(expires: string): Date | null {
  const match = /^(\d{4})-(\d{2})$/.exec(expires);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]), 1);
}

/** How many days before a card stops working it counts as expiring soon. */
export const EXPIRY_SOON_DAYS = 45;

export type ExpiryState = 'expired' | 'soon' | null;

/** Whether a card has expired, expires within `EXPIRY_SOON_DAYS`, or neither. */
export function expiryState(method: Pick<PaymentMethod, 'expires'>, today: Date): ExpiryState {
  const end = expiryEnd(method.expires);
  if (!end) return null;
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (day >= end) return 'expired';
  const soon = new Date(day.getFullYear(), day.getMonth(), day.getDate() + EXPIRY_SOON_DAYS);
  return soon >= end ? 'soon' : null;
}

/**
 * When to remind that a card expires: at the reminder time on the 1st of its expiry month, about
 * a month ahead, so there is time to get the new card onto the subscriptions.
 */
export function expiryReminderTime(expires: string, hour: number, minute: number): Date | null {
  const end = expiryEnd(expires);
  if (!end) return null;
  return new Date(end.getFullYear(), end.getMonth() - 1, 1, hour, minute);
}

/** Distinct countries already entered, A to Z, for suggestions. */
export function knownCountries(methods: PaymentMethod[]): string[] {
  return [...new Set(methods.map((m) => m.country.trim()).filter(Boolean))].sort();
}
