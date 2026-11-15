import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyChanged } from '@/db/changes';

export type CategoryNode = { name: string; subcategories: string[] };

type Row = { id: number; name: string; parent_id: number };

/** Categories in display order, each with its subcategories in order. */
export async function listCategoryTree(db: SQLiteDatabase): Promise<CategoryNode[]> {
  const rows = await db.getAllAsync<Row>(
    'SELECT id, name, parent_id FROM categories ORDER BY sort_order, name',
  );
  return rows
    .filter((row) => row.parent_id === 0)
    .map((top) => ({
      name: top.name,
      subcategories: rows.filter((row) => row.parent_id === top.id).map((row) => row.name),
    }));
}

async function idOf(db: SQLiteDatabase, category: string): Promise<number | null> {
  const row = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM categories WHERE parent_id = 0 AND name = ?',
    category,
  );
  return row?.id ?? null;
}

/** Adds a category, or a subcategory when `parent` is given. Returns false if it exists already. */
export async function addCategory(
  db: SQLiteDatabase,
  name: string,
  parent?: string,
): Promise<boolean> {
  const parentId = parent ? await idOf(db, parent) : 0;
  if (parentId === null) return false;
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO categories (name, parent_id, sort_order)
     VALUES (?, ?, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories WHERE parent_id = ?))`,
    name.trim(),
    parentId,
    parentId,
  );
  notifyChanged('categories');
  return result.changes > 0;
}

/** Renames a category or subcategory and every subscription that uses it. */
export async function renameCategory(
  db: SQLiteDatabase,
  from: string,
  to: string,
  parent?: string,
): Promise<boolean> {
  const name = to.trim();
  if (!name || name === from) return false;
  const parentId = parent ? await idOf(db, parent) : 0;
  if (parentId === null) return false;
  const taken = await db.getFirstAsync(
    'SELECT 1 FROM categories WHERE parent_id = ? AND name = ?',
    parentId,
    name,
  );
  if (taken) return false;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE categories SET name = ? WHERE parent_id = ? AND name = ?',
      name,
      parentId,
      from,
    );
    if (parent) {
      await db.runAsync(
        'UPDATE subscriptions SET subcategory = ? WHERE category = ? AND subcategory = ?',
        name,
        parent,
        from,
      );
    } else {
      await db.runAsync('UPDATE subscriptions SET category = ? WHERE category = ?', name, from);
    }
  });
  notifyChanged('categories', 'subscriptions');
  return true;
}

/** How many subscriptions use a category, or one of its subcategories. */
export async function countUsing(
  db: SQLiteDatabase,
  name: string,
  parent?: string,
): Promise<number> {
  const row = parent
    ? await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM subscriptions WHERE category = ? AND subcategory = ?',
        parent,
        name,
      )
    : await db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM subscriptions WHERE category = ?',
        name,
      );
  return row?.n ?? 0;
}

/**
 * Deletes a category with its subcategories, or one subcategory. Subscriptions that used it move
 * to `moveTo` (a category) or, for a subcategory, simply lose it.
 */
export async function deleteCategory(
  db: SQLiteDatabase,
  name: string,
  options: { parent?: string; moveTo?: string },
): Promise<void> {
  const { parent, moveTo } = options;
  await db.withTransactionAsync(async () => {
    if (parent) {
      const parentId = await idOf(db, parent);
      await db.runAsync(
        'DELETE FROM categories WHERE parent_id = ? AND name = ?',
        parentId ?? -1,
        name,
      );
      await db.runAsync(
        "UPDATE subscriptions SET subcategory = '' WHERE category = ? AND subcategory = ?",
        parent,
        name,
      );
    } else {
      const id = await idOf(db, name);
      await db.runAsync('DELETE FROM categories WHERE id = ? OR parent_id = ?', id ?? -1, id ?? -1);
      await db.runAsync(
        "UPDATE subscriptions SET category = ?, subcategory = '' WHERE category = ?",
        moveTo ?? 'Other',
        name,
      );
    }
  });
  notifyChanged('categories', 'subscriptions');
}

/** Moves a category or subcategory one place up (-1) or down (+1) among its siblings. */
export async function moveCategory(
  db: SQLiteDatabase,
  name: string,
  by: -1 | 1,
  parent?: string,
): Promise<void> {
  const parentId = parent ? await idOf(db, parent) : 0;
  if (parentId === null) return;
  const siblings = await db.getAllAsync<{ id: number; name: string }>(
    'SELECT id, name FROM categories WHERE parent_id = ? ORDER BY sort_order, name',
    parentId,
  );
  const index = siblings.findIndex((s) => s.name === name);
  const target = index + by;
  if (index === -1 || target < 0 || target >= siblings.length) return;
  [siblings[index], siblings[target]] = [siblings[target], siblings[index]];
  await db.withTransactionAsync(async () => {
    for (const [order, sibling] of siblings.entries()) {
      await db.runAsync('UPDATE categories SET sort_order = ? WHERE id = ?', order, sibling.id);
    }
  });
  notifyChanged('categories');
}
