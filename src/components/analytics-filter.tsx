import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { FILTER_KINDS, type ChargeFilter, type GroupBy } from '@/lib/analytics';

type Choices = Record<GroupBy, { key: string; label: string }[]>;

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? theme.tint : theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <ThemedText
        type="small"
        numberOfLines={1}
        style={{ color: selected ? theme.onTint : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/**
 * The Filter button at the top of Analytics. It is filled in while a filter is on, and opens a
 * sheet with every value per kind.
 */
export function AnalyticsFilter({
  filter,
  choices,
  onChange,
  hint = strings.analytics.filter.hint,
}: {
  filter: ChargeFilter;
  choices: Choices;
  onChange: (filter: ChargeFilter) => void;
  /** What the filter applies to, under the sheet's title. */
  hint?: string;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Counts kinds rather than values, so "all but one category" reads as one filter, not ten.
  const count = FILTER_KINDS.filter((kind) => (filter[kind]?.length ?? 0) > 0).length;

  const toggle = (kind: GroupBy, key: string) => {
    const current = filter[kind] ?? [];
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    onChange({ ...filter, [kind]: next });
  };
  const setAll = (kind: GroupBy, all: boolean) =>
    onChange({ ...filter, [kind]: all ? choices[kind].map((c) => c.key) : [] });
  const close = () => {
    setQuery('');
    setOpen(false);
  };
  const needle = query.trim().toLowerCase();

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.chip,
          styles.filterButton,
          { borderColor: theme.tint, backgroundColor: count > 0 ? theme.tint : 'transparent' },
          pressed && styles.pressed,
        ]}>
        <ThemedText type="small" style={{ color: count > 0 ? theme.onTint : theme.tint }}>
          {count > 0
            ? strings.analytics.filter.buttonCount(count)
            : strings.analytics.filter.button}
        </ThemedText>
      </Pressable>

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
            {hint}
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
              const allPicked = picked.length >= choices[kind].length;
              return (
                <View key={kind} style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <ThemedText type="smallBold" themeColor="textSecondary" style={styles.flex}>
                      {strings.analytics.groupBy[kind]}
                    </ThemedText>
                    <Pressable
                      onPress={() => setAll(kind, !allPicked)}
                      accessibilityRole="button"
                      hitSlop={Spacing.two}>
                      <ThemedText type="small" style={{ color: theme.tint }}>
                        {allPicked
                          ? strings.analytics.filter.selectNone
                          : strings.analytics.filter.selectAll}
                      </ThemedText>
                    </Pressable>
                  </View>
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
    alignItems: 'flex-start',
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
