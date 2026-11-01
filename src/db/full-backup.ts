import type { SQLiteDatabase } from 'expo-sqlite';

import { DATABASE_VERSION } from '@/db/migrations';
import { notifyChanged } from '@/db/subscriptions';
import {
  BACKUP_APP,
  BACKUP_TABLES,
  type BackupRow,
  type BackupTable,
  type FullBackup,
} from '@/lib/full-backup';

/** Every row of every backed-up table. */
export async function exportFullBackup(db: SQLiteDatabase, now = new Date()): Promise<FullBackup> {
  const tables: FullBackup['tables'] = {};
  for (const table of BACKUP_TABLES) {
    tables[table] = await db.getAllAsync<BackupRow>(`SELECT * FROM ${table} ORDER BY rowid`);
  }
  return {
    app: BACKUP_APP,
    format: 1,
    schemaVersion: DATABASE_VERSION,
    exportedAt: now.toISOString(),
    tables,
  };
}

async function columnsOf(db: SQLiteDatabase, table: BackupTable): Promise<Set<string>> {
  const info = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(info.map((column) => column.name));
}

/**
 * Replaces the tables in the backup with its rows, in one transaction, so a failure leaves
 * everything as it was. Tables the backup lacks are kept. Columns added since the backup was made
 * take their defaults; columns this version no longer has are skipped.
 */
export async function restoreFullBackup(db: SQLiteDatabase, backup: FullBackup): Promise<void> {
  const present = BACKUP_TABLES.filter((table) => backup.tables[table] !== undefined);
  await db.withTransactionAsync(async () => {
    // Children first, so nothing points at a deleted row.
    for (const table of [...present].reverse()) {
      await db.runAsync(`DELETE FROM ${table}`);
    }
    for (const table of present) {
      const known = await columnsOf(db, table);
      for (const row of backup.tables[table] ?? []) {
        const columns = Object.keys(row).filter((column) => known.has(column));
        if (columns.length === 0) continue;
        await db.runAsync(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          columns.map((column) => row[column]),
        );
      }
    }
  });
  notifyChanged();
}
