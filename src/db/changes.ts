/**
 * Tells screens which kind of data a write touched, so only the queries that read it run again.
 * No database code here.
 */

export type ChangeTopic =
  /** Subscriptions, their past plans and their change log. */
  | 'subscriptions'
  /** Logged bills. */
  | 'payments'
  | 'categories'
  | 'paymentMethods'
  /** App-wide choices from Settings, including the Analytics chart's set-up. */
  | 'settings'
  /** Today's rates: downloaded ones and the ones you typed. */
  | 'rates'
  /** Saved rates of past days. */
  | 'rateHistory';

export const ALL_TOPICS: readonly ChangeTopic[] = [
  'subscriptions',
  'payments',
  'categories',
  'paymentMethods',
  'settings',
  'rates',
  'rateHistory',
];

type Listener = (topics: ReadonlySet<ChangeTopic>) => void;

const listeners = new Set<Listener>();

export function onDataChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Call after a write with the topics it touched. Without any, everything counts as changed. */
export function notifyChanged(...topics: ChangeTopic[]) {
  const changed = new Set(topics.length > 0 ? topics : ALL_TOPICS);
  // Copied first, so a listener that unsubscribes while being called doesn't skip another.
  for (const listener of [...listeners]) listener(changed);
}
