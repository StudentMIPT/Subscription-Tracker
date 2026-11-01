/**
 * Everything in the app as one JSON file: subscriptions with their plan history and change log,
 * categories, payment methods, settings, your own rates and downloaded rate history. Restoring it
 * replaces what's on the phone, so it can move the app to a new phone without losing anything.
 */
import { strings } from '@/i18n/en';

/** Tables saved in a full backup, parents before the rows that point at them. */
export const BACKUP_TABLES = [
  'subscriptions',
  'past_plans',
  'subscription_events',
  'payments',
  'categories',
  'payment_methods',
  'app_settings',
  'exchange_rates',
  'rate_history',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

/** A table row as SQLite returns it. */
export type BackupRow = Record<string, string | number | null>;

export type FullBackup = {
  app: typeof BACKUP_APP;
  /** Bumped only if the file layout itself changes. */
  format: 1;
  /** The database version (`PRAGMA user_version`) the rows come from. */
  schemaVersion: number;
  /** ISO time the backup was made. */
  exportedAt: string;
  tables: Partial<Record<BackupTable, BackupRow[]>>;
};

export const BACKUP_APP = 'subscription-tracker';

export function fullBackupToJson(backup: FullBackup): string {
  return JSON.stringify(backup, null, 2);
}

export type ParsedBackup = { backup: FullBackup; error: null } | { backup: null; error: string };

const isRow = (value: unknown): value is BackupRow =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every(
    (v) => v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)),
  );

/**
 * Reads and checks a backup file. A backup from a newer version of the app is refused, since it
 * may hold data this version would drop. Tables this version doesn't know are ignored.
 */
export function parseFullBackup(text: string, currentSchemaVersion: number): ParsedBackup {
  const fail = (error: string): ParsedBackup => ({ backup: null, error });
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail(strings.fullBackup.notBackup);
  }
  if (typeof data !== 'object' || data === null) return fail(strings.fullBackup.notBackup);
  const raw = data as Record<string, unknown>;
  if (raw.app !== BACKUP_APP || raw.format !== 1) return fail(strings.fullBackup.notBackup);
  if (typeof raw.schemaVersion !== 'number' || !Number.isInteger(raw.schemaVersion))
    return fail(strings.fullBackup.notBackup);
  if (raw.schemaVersion > currentSchemaVersion) return fail(strings.fullBackup.tooNew);
  if (typeof raw.tables !== 'object' || raw.tables === null)
    return fail(strings.fullBackup.notBackup);

  const source = raw.tables as Record<string, unknown>;
  const tables: FullBackup['tables'] = {};
  for (const table of BACKUP_TABLES) {
    const rows = source[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows) || !rows.every(isRow)) return fail(strings.fullBackup.damaged(table));
    tables[table] = rows;
  }
  return {
    backup: {
      app: BACKUP_APP,
      format: 1,
      schemaVersion: raw.schemaVersion,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
      tables,
    },
    error: null,
  };
}
