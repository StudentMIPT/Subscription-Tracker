import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import type { ListFilter } from '@/lib/list-filter';
import type { SubscriptionStatus } from '@/lib/subscription';

type ListFilterBarProps = {
  filter: ListFilter;
  onChange: (filter: ListFilter) => void;
  statuses: SubscriptionStatus[];
  categories: string[];
};

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/**
 * A search field and one scrolling row of filter chips: statuses, then categories. Chips of the
 * same kind add up (Active or Trial); the two kinds narrow each other (Active and Entertainment).
 */
export function ListFilterBar({ filter, onChange, statuses, categories }: ListFilterBarProps) {
  const theme = useTheme();

  const chip = (key: string, label: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? theme.tint : theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="small" style={{ color: selected ? theme.onTint : theme.text }}>
        {label}
      </ThemedText>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <TextInput
        value={filter.query}
        onChangeText={(query) => onChange({ ...filter, query })}
        placeholder={strings.list.searchPlaceholder}
        placeholderTextColor={theme.textSecondary}
        accessibilityLabel={strings.list.searchPlaceholder}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chips}>
        {statuses.map((status) =>
          chip(status, strings.statuses[status], filter.statuses.includes(status), () =>
            onChange({ ...filter, statuses: toggle(filter.statuses, status) }),
          ),
        )}
        {statuses.length > 0 && categories.length > 0 && (
          <View style={[styles.divider, { backgroundColor: theme.separator }]} />
        )}
        {categories.map((category) =>
          chip(`c:${category}`, category, filter.categories.includes(category), () =>
            onChange({ ...filter, categories: toggle(filter.categories, category) }),
          ),
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  search: {
    fontSize: 16,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
  },
  chips: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  chip: {
    paddingVertical: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
  divider: {
    width: 1,
    height: 20,
  },
  pressed: {
    opacity: 0.7,
  },
});
