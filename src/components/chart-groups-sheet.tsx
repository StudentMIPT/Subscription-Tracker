import { useState } from 'react';
import { Modal, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';

export type GroupChoice = { key: string; label: string; totalMinor: number };

type ChartGroupsSheetProps = {
  visible: boolean;
  /** What the groups are, such as "subscriptions", for the title. */
  title: string;
  /** Every group with spending on the chart, biggest first. */
  groups: GroupChoice[];
  /** The groups with their own colour now, in colour order. */
  shown: string[];
  /** True when `shown` is the automatic pick of the biggest groups. */
  automatic: boolean;
  colors: readonly string[];
  restColor: string;
  money: (minor: number) => string;
  /** A new list of picked groups, or `undefined` to go back to the biggest ones. */
  onChange: (picked: string[] | undefined) => void;
  onClose: () => void;
};

/** Show the search field once the list is longer than this. */
const SEARCH_FROM = 10;

/**
 * Picks which groups get their own colour on the Spent per month chart; everything else is drawn
 * together as "Everything else". Each tap applies at once, so the chart behind is already updated.
 */
export function ChartGroupsSheet({
  visible,
  title,
  groups,
  shown,
  automatic,
  colors,
  restColor,
  money,
  onChange,
  onClose,
}: ChartGroupsSheetProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');
  const max = colors.length;
  const full = shown.length >= max;

  const close = () => {
    setQuery('');
    onClose();
  };
  const toggle = (key: string) => {
    if (shown.includes(key)) onChange(shown.filter((k) => k !== key));
    else if (!full) onChange([...shown, key]);
  };

  const needle = query.trim().toLowerCase();
  const matching = needle ? groups.filter((g) => g.label.toLowerCase().includes(needle)) : groups;
  // Coloured ones first, in colour order, then the rest biggest first.
  const sections = [
    {
      title: strings.analytics.choose.inColour,
      data: shown
        .map((key) => matching.find((g) => g.key === key))
        .filter((g): g is GroupChoice => g !== undefined),
    },
    {
      title: strings.analytics.choose.inRest,
      data: matching.filter((g) => !shown.includes(g.key)),
    },
  ].filter((section) => section.data.length > 0);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}>
      <ThemedView style={styles.sheet}>
        <View style={styles.header}>
          <ThemedText type="smallBold">{title}</ThemedText>
          <Pressable onPress={close} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText style={{ color: theme.tint }}>{strings.analytics.choose.done}</ThemedText>
          </Pressable>
        </View>
        <View style={styles.intro}>
          <ThemedText type="small" themeColor="textSecondary">
            {strings.analytics.choose.hint(max)}
          </ThemedText>
          <Pressable
            onPress={() => onChange(undefined)}
            disabled={automatic}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.auto,
              { backgroundColor: automatic ? theme.backgroundSelected : theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="small" themeColor={automatic ? 'textSecondary' : 'text'}>
              {automatic
                ? strings.analytics.choose.automaticOn
                : strings.analytics.choose.automatic}
            </ThemedText>
          </Pressable>
        </View>
        {groups.length > SEARCH_FROM && (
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
        )}
        <SectionList
          sections={sections}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => (
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
              {section.title}
            </ThemedText>
          )}
          keyExtractor={(g) => g.key}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => (
            <View style={[styles.separator, { backgroundColor: theme.separator }]} />
          )}
          ListHeaderComponent={
            full ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.full}>
                {strings.analytics.choose.full(max)}
              </ThemedText>
            ) : undefined
          }
          renderItem={({ item }) => {
            const index = shown.indexOf(item.key);
            const on = index >= 0;
            const disabled = !on && full;
            return (
              <Pressable
                onPress={() => toggle(item.key)}
                disabled={disabled}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled }}
                style={({ pressed }) => [
                  styles.row,
                  disabled && styles.disabled,
                  pressed && styles.pressed,
                ]}>
                <View
                  style={[styles.swatch, { backgroundColor: on ? colors[index] : restColor }]}
                />
                <ThemedText numberOfLines={1} style={styles.flex}>
                  {item.label}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {money(item.totalMinor)}
                </ThemedText>
                <ThemedText style={[styles.check, { color: theme.tint }]}>
                  {on ? '✓' : ''}
                </ThemedText>
              </Pressable>
            );
          }}
        />
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  intro: {
    gap: Spacing.two,
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  auto: {
    paddingVertical: Spacing.one + Spacing.half,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
  search: {
    fontSize: 16,
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
  },
  list: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.six,
  },
  full: {
    paddingBottom: Spacing.two,
  },
  sectionTitle: {
    paddingTop: Spacing.three,
    paddingBottom: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two + Spacing.one,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  flex: {
    flex: 1,
  },
  check: {
    width: 20,
    textAlign: 'right',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.5,
  },
});
