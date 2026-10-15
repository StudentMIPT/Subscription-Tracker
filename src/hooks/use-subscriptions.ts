import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

import {
  getSubscription,
  listCategories,
  listSubscriptions,
  onSubscriptionsChanged,
} from '@/db/subscriptions';
import type { Subscription } from '@/lib/subscription';

/** Bumps a counter on every write so the queries below re-run. */
function useChangeVersion() {
  const [version, setVersion] = useState(0);
  useEffect(() => onSubscriptionsChanged(() => setVersion((v) => v + 1)), []);
  return version;
}

/** All subscriptions, or `null` while loading. */
export function useSubscriptions(): Subscription[] | null {
  const db = useSQLiteContext();
  const version = useChangeVersion();
  const [items, setItems] = useState<Subscription[] | null>(null);

  useEffect(() => {
    let active = true;
    listSubscriptions(db).then((rows) => {
      if (active) setItems(rows);
    });
    return () => {
      active = false;
    };
  }, [db, version]);

  return items;
}

/** One subscription: `undefined` while loading, `null` if it doesn't exist. */
export function useSubscription(id: number): Subscription | null | undefined {
  const db = useSQLiteContext();
  const [item, setItem] = useState<Subscription | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    getSubscription(db, id).then((row) => {
      if (active) setItem(row);
    });
    return () => {
      active = false;
    };
  }, [db, id]);

  return item;
}

export function useCategories(): string[] {
  const db = useSQLiteContext();
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    listCategories(db).then((rows) => {
      if (active) setCategories(rows);
    });
    return () => {
      active = false;
    };
  }, [db]);

  return categories;
}
