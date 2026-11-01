import type { SQLiteDatabase } from 'expo-sqlite';

import { restoreFullBackup } from '@/db/full-backup';
import { BACKUP_APP, type FullBackup } from '@/lib/full-backup';

function fakeDb(columns: Record<string, string[]>) {
  const statements: { sql: string; params: unknown }[] = [];
  const db = {
    getAllAsync: async (sql: string) => {
      const table = /table_info\((\w+)\)/.exec(sql)?.[1] ?? '';
      return (columns[table] ?? []).map((name) => ({ name }));
    },
    runAsync: async (sql: string, params?: unknown) => {
      statements.push({ sql, params });
      return { changes: 1, lastInsertRowId: 1 };
    },
    withTransactionAsync: async (task: () => Promise<void>) => task(),
  };
  return { db: db as unknown as SQLiteDatabase, statements };
}

const backup: FullBackup = {
  app: BACKUP_APP,
  format: 1,
  schemaVersion: 13,
  exportedAt: '2026-11-01T10:00:00.000Z',
  tables: {
    subscriptions: [{ id: 1, name: 'Netflix', dropped_column: 'x' }],
    past_plans: [{ id: 5, subscription_id: 1 }],
  },
};

describe('restoreFullBackup', () => {
  it('replaces only the tables in the backup, children deleted first', async () => {
    const { db, statements } = fakeDb({
      subscriptions: ['id', 'name'],
      past_plans: ['id', 'subscription_id'],
    });
    await restoreFullBackup(db, backup);
    expect(statements.map((s) => s.sql)).toEqual([
      'DELETE FROM past_plans',
      'DELETE FROM subscriptions',
      'INSERT INTO subscriptions (id, name) VALUES (?, ?)',
      'INSERT INTO past_plans (id, subscription_id) VALUES (?, ?)',
    ]);
    expect(statements[2].params).toEqual([1, 'Netflix']);
  });
});
