import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import {
  addCategory,
  countUsing,
  deleteCategory,
  moveCategory,
  renameCategory,
  type CategoryNode,
} from '@/db/categories';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';

/** What the inline text field is doing: adding or renaming a category or a subcategory. */
type Editing =
  { mode: 'add'; parent?: string } | { mode: 'rename'; name: string; parent?: string } | null;

/** Categories and their subcategories: add, rename, delete and reorder, for the Settings tab. */
export function CategorySettings({ tree }: { tree: CategoryNode[] }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  const startEdit = (next: NonNullable<Editing>) => {
    setEditing(next);
    setText(next.mode === 'rename' ? next.name : '');
    setError('');
  };

  async function submit() {
    if (!editing) return;
    const name = text.trim();
    if (!name) return setEditing(null);
    const ok =
      editing.mode === 'add'
        ? await addCategory(db, name, editing.parent)
        : name === editing.name || (await renameCategory(db, editing.name, name, editing.parent));
    if (!ok) {
      setError(strings.categories.taken(name));
      return;
    }
    if (editing.mode === 'add' && editing.parent) setOpen(editing.parent);
    setEditing(null);
  }

  async function remove(name: string, parent?: string) {
    const used = await countUsing(db, name, parent);
    const moveTo =
      tree.find((c) => c.name !== name && c.name === 'Other')?.name ??
      tree.find((c) => c.name !== name)?.name;
    const run = () => deleteCategory(db, name, { parent, moveTo });
    const message = parent
      ? strings.categories.deleteSubMessage(used)
      : strings.categories.deleteMessage(used, moveTo ?? '');
    // Alert has no buttons on web, so delete straight away there.
    if (Platform.OS === 'web') return run();
    Alert.alert(strings.categories.deleteTitle(name), message, [
      { text: strings.form.cancel, style: 'cancel' },
      { text: strings.categories.delete, style: 'destructive', onPress: run },
    ]);
  }

  const field = (
    <View style={styles.editRow}>
      <TextInput
        value={text}
        onChangeText={setText}
        autoFocus
        onSubmitEditing={submit}
        returnKeyType="done"
        placeholder={
          editing?.mode === 'add' && editing.parent
            ? strings.categories.newSubcategory
            : strings.categories.newCategory
        }
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={strings.categories.nameLabel}
        style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
      />
      <SmallButton label={strings.form.save} onPress={submit} />
      <SmallButton label={strings.form.cancel} onPress={() => setEditing(null)} />
    </View>
  );
  const isEditing = (mode: 'add' | 'rename', name?: string, parent?: string) =>
    editing?.mode === mode &&
    editing.parent === parent &&
    (mode === 'add' || (editing.mode === 'rename' && editing.name === name));

  return (
    <View style={styles.container}>
      {tree.map((category, index) => {
        const expanded = open === category.name;
        return (
          <View key={category.name} style={styles.group}>
            {isEditing('rename', category.name) ? (
              field
            ) : (
              <View style={styles.row}>
                <Pressable
                  onPress={() => setOpen(expanded ? null : category.name)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  style={styles.flex}>
                  <ThemedText>
                    {expanded ? '▾' : '▸'} {category.name}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {strings.categories.subcategoryCount(category.subcategories.length)}
                  </ThemedText>
                </Pressable>
                <IconButton
                  label="↑"
                  accessibilityLabel={strings.settings.moveUp(category.name)}
                  disabled={index === 0}
                  onPress={() => moveCategory(db, category.name, -1)}
                />
                <IconButton
                  label="↓"
                  accessibilityLabel={strings.settings.moveDown(category.name)}
                  disabled={index === tree.length - 1}
                  onPress={() => moveCategory(db, category.name, 1)}
                />
                <IconButton
                  label="✎"
                  accessibilityLabel={strings.categories.rename(category.name)}
                  onPress={() => startEdit({ mode: 'rename', name: category.name })}
                />
                <IconButton
                  label="✕"
                  accessibilityLabel={strings.categories.deleteTitle(category.name)}
                  disabled={tree.length === 1}
                  onPress={() => remove(category.name)}
                />
              </View>
            )}

            {expanded && (
              <View style={styles.children}>
                {category.subcategories.map((name) =>
                  isEditing('rename', name, category.name) ? (
                    <View key={name}>{field}</View>
                  ) : (
                    <View key={name} style={styles.row}>
                      <ThemedText style={styles.flex}>{name}</ThemedText>
                      <IconButton
                        label="✎"
                        accessibilityLabel={strings.categories.rename(name)}
                        onPress={() => startEdit({ mode: 'rename', name, parent: category.name })}
                      />
                      <IconButton
                        label="✕"
                        accessibilityLabel={strings.categories.deleteTitle(name)}
                        onPress={() => remove(name, category.name)}
                      />
                    </View>
                  ),
                )}
                {isEditing('add', undefined, category.name) ? (
                  field
                ) : (
                  <TextLink
                    label={strings.categories.addSubcategory}
                    onPress={() => startEdit({ mode: 'add', parent: category.name })}
                  />
                )}
              </View>
            )}
          </View>
        );
      })}

      {isEditing('add') ? (
        field
      ) : (
        <Pressable
          onPress={() => startEdit({ mode: 'add' })}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.background },
            pressed && styles.pressed,
          ]}>
          <ThemedText style={{ color: theme.tint }}>{strings.categories.addCategory}</ThemedText>
        </Pressable>
      )}
      {error !== '' && (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      )}
    </View>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={Spacing.two}>
      <ThemedText type="small" style={{ color: theme.tint }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={Spacing.one}>
      <ThemedText type="small" style={{ color: theme.tint }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function IconButton({
  label,
  accessibilityLabel,
  onPress,
  disabled,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={Spacing.one}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: theme.background },
        (pressed || disabled) && styles.pressed,
      ]}>
      <ThemedText style={{ color: theme.tint }}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  group: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  children: {
    gap: Spacing.two,
    paddingLeft: Spacing.four,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Spacing.two,
  },
  button: {
    alignItems: 'center',
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: Spacing.two + Spacing.one,
  },
  pressed: {
    opacity: 0.4,
  },
});
