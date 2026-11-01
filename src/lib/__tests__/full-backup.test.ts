import { BACKUP_APP, fullBackupToJson, parseFullBackup, type FullBackup } from '@/lib/full-backup';

const backup: FullBackup = {
  app: BACKUP_APP,
  format: 1,
  schemaVersion: 13,
  exportedAt: '2026-11-01T10:00:00.000Z',
  tables: {
    subscriptions: [{ id: 1, name: 'Netflix', amount_minor: 1599, reminder_days: null }],
    app_settings: [{ key: 'default_currency', value: '"EUR"' }],
  },
};

describe('parseFullBackup', () => {
  it('reads back what was saved', () => {
    expect(parseFullBackup(fullBackupToJson(backup), 13)).toEqual({ backup, error: null });
  });

  it('accepts a backup from an older database version', () => {
    const old = { ...backup, schemaVersion: 11 };
    expect(parseFullBackup(fullBackupToJson(old), 13).backup).toEqual(old);
  });

  it('refuses a backup from a newer version of the app', () => {
    const result = parseFullBackup(fullBackupToJson({ ...backup, schemaVersion: 14 }), 13);
    expect(result.error).toMatch(/newer version/);
  });

  it('refuses files that are not backups', () => {
    expect(parseFullBackup('name,price\nNetflix,9.99', 13).error).toMatch(/not a backup/);
    expect(parseFullBackup('{"app":"other","format":1}', 13).error).toMatch(/not a backup/);
    expect(parseFullBackup('[]', 13).error).toMatch(/not a backup/);
  });

  it('refuses damaged tables and ignores unknown ones', () => {
    const damaged = { ...backup, tables: { subscriptions: [{ id: { nested: true } }] } };
    expect(parseFullBackup(JSON.stringify(damaged), 13).error).toMatch(/damaged \(subscriptions\)/);
    const extra = { ...backup, tables: { ...backup.tables, widgets: [{ id: 1 }] } };
    expect(parseFullBackup(JSON.stringify(extra), 13).backup?.tables).toEqual(backup.tables);
  });
});
