import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { FILTER_KINDS, filterCount, type ChargeFilter, type GroupBy } from '@/lib/analytics';

type Choices = Record<GroupBy, { key: string; label: string }[]>;

function Chip({
  label,
  selected,
  onPress,
  onRemove,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Shows a ✕ and makes the chip a remove button. */
  onRemove?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onRemove ? 'button' : 'checkbox'}
      accessibilityState={onRemove ? undefined : { checked: selected }}
      accessibilityLabel={onRemove ? strings.analytics.filter.remove(label) : label}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? theme.tint : theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <ThemedText
        type="small"
        numberOfLines={1}
        style={{ color: selected ? theme.onTint : theme.text }}>
        {onRemove ? `${label}  ✕` : label}
      </ThemedText>
    </Pressable>
  );
}

/**
 * The Filter row at the top of Analytics: a Filter button, the values picked so far as chips you
 * tap to remove, and Clear. The button opens a sheet with every value per kind.
 */
export function AnalyticsFilter({
  filter,
  choices,
  onChange,
}: {
  filter: ChargeFilter;
  choices: Choices;
  onChange: (filter: ChargeFilter) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const count = filterCount(filter);

  const labelOf = (kind: GroupBy, key: string) =>
    choices[kind].find((c) => c.key === key)?.label ?? key;
  const toggle = (kind: GroupBy, key: string) => {
    const current = filter[kind] ?? [];
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    onChange({ ...filter, [kind]: next });
  };
  const close = () => {
    setQuery('');
    setOpen(false);
  };
  const needle = query.trim().toLowerCase();

  return (
    <View style={styles.bar}>
      <View style={styles.row}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.chip,
            styles.filterButton,
            { borderColor: theme.tint },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="small" style={{ color: theme.tint }}>
            {count > 0
              ? strings.analytics.filter.buttonCount(count)
              : strings.analytics.filter.button}
          </ThemedText>
        </Pressable>
        {FILTER_KINDS.flatMap((kind) =>
          (filter[kind] ?? []).map((key) => (
            <Chip
              key={`${kind}:${key}`}
              label={labelOf(kind, key)}
              selected
              onRemove
              onPress={() => toggle(kind, key)}
            />
          )),
        )}
        {count > 0 && (
          <Pressable onPress={() => onChange({})} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {strings.analytics.filter.clear}
            </ThemedText>
          </Pressable>
        )}
      </View>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={close}>
        <ThemedView style={styles.sheet}>
          <View style={styles.header}>
            <ThemedText type="smallBold">{strings.analytics.filter.title}</ThemedText>
            <View style={styles.headerActions}>
              {count > 0 && (
                <Pressable
                  onPress={() => onChange({})}
                  accessibilityRole="button"
                  hitSlop={Spacing.two}>
                  <ThemedText style={{ color: theme.tint }}>
                    {strings.analytics.filter.clear}
                  </ThemedText>
                </Pressable>
              )}
              <Pressable onPress={close} accessibilityRole="button" hitSlop={Spacing.two}>
                <ThemedText style={{ color: theme.tint }}>
                  {strings.analytics.choose.done}
                </ThemedText>
              </Pressable>
            </View>
          </View>
          <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
            {strings.analytics.filter.hint}
          </ThemedText>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={strings.analytics.choose.search}
            placeholderTextColor={theme.textSecondary}
            accessibilityLabel={strings.analytics.choose.search}
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
          <ScrollView contentContainerStyle={styles.sections} keyboardShouldPersistTaps="handled">
            {FILTER_KINDS.map((kind) => {
              const picked = filter[kind] ?? [];
              const shown = choices[kind].filter(
                (c) => picked.includes(c.key) || !needle || c.label.toLowerCase().includes(needle),
              );
              if (shown.length === 0) return null;
              return (
                <View key={kind} style={styles.section}>
                  <ThemedText type="smallBold" themeColor="textSecondary">
                    {strings.analytics.groupBy[kind]}
                  </ThemedText>
                  <View style={styles.wrap}>
                    {shown.map((c) => (
                      <Chip
                        key={c.key}
                        label={c.label}
                        selected={picked.includes(c.key)}
                        onPress={() => toggle(kind, c.key)}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </ThemedView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  chip: {
    maxWidth: '100%',
    paddingVertical: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
  filterButton: {
    borderWidth: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  sheet: {
    flex: 1,
    paddingTop: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  headerActions: {
    flexDirection: 'row',
    gap: Spacing.four,
  },
  hint: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  search: {
    fontSize: 16,
    marginHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
  },
  sections: {
    gap: Spacing.four,
    padding: Spacing.three,
    paddingBottom: Spacing.six,
  },
  section: {
    gap: Spacing.two,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
