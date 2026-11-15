import type { SQLiteDatabase } from 'expo-sqlite';
import { useSQLiteContext } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';

import { onDataChanged, type ChangeTopic } from '@/db/changes';

/** A read from the database that screens share: one run, however many of them show it. */
export type Query<T> = {
  /** Names the result; two queries with the same key share it. */
  key: string;
  /** The result is read again after a write to any of these. */
  topics: readonly ChangeTopic[];
  load: (db: SQLiteDatabase) => Promise<T>;
};

type Entry<T> = {
  value: T | undefined;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => T | undefined;
};

const caches = new WeakMap<SQLiteDatabase, Map<string, Entry<unknown>>>();

function entryFor<T>(db: SQLiteDatabase, query: Query<T>): Entry<T> {
  let cache = caches.get(db);
  if (!cache) {
    cache = new Map();
    caches.set(db, cache);
  }
  const existing = cache.get(query.key);
  if (existing) return existing as Entry<T>;

  const listeners = new Set<() => void>();
  let run = 0;
  let stopWatching: (() => void) | undefined;
  const reload = () => {
    const mine = (run += 1);
    query.load(db).then(
      (value) => {
        // A later reload has the newer answer.
        if (mine !== run) return;
        entry.value = value;
        for (const listener of [...listeners]) listener();
      },
      (error) => console.warn(`Could not read ${query.key}`, error),
    );
  };
  const entry: Entry<T> = {
    value: undefined,
    getSnapshot: () => entry.value,
    subscribe: (listener) => {
      listeners.add(listener);
      if (listeners.size === 1) {
        // First screen to show it: read it, and keep it fresh while anyone is looking.
        cache.set(query.key, entry as Entry<unknown>);
        stopWatching = onDataChanged((changed) => {
          if (query.topics.some((topic) => changed.has(topic))) reload();
        });
        reload();
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        // Nobody is looking any more: forget it, so the next screen starts from a fresh read.
        stopWatching?.();
        stopWatching = undefined;
        run += 1;
        entry.value = undefined;
        if (cache.get(query.key) === entry) cache.delete(query.key);
      };
    },
  };
  cache.set(query.key, entry as Entry<unknown>);
  return entry;
}

/**
 * The query's result, or `undefined` until the first read finishes. Screens showing the same query
 * share one read and one result, so a second screen has it at once, and it is read again only
 * after a write to one of its topics. The old result stays on screen while the new one loads.
 */
export function useQuery<T>(query: Query<T>): T | undefined {
  const db = useSQLiteContext();
  const entry = entryFor(db, query);
  return useSyncExternalStore(entry.subscribe, entry.getSnapshot, entry.getSnapshot);
}
