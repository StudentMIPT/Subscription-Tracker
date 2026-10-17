import { useState } from 'react';
import { Modal, Pressable, SectionList, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { currencyName, currencySections } from '@/lib/currency';

type CurrencyOptions = {
  /** Shown first, in this order. */
  favourites?: readonly string[];
  /** Currencies other subscriptions already use; shown right after the favourites. */
  inUse?: readonly string[];
  /** Currencies that have an exchange rate. Others get a hint, since totals can't convert them. */
  hasRate?: (currency: string) => boolean;
};

type CurrencyPickerProps = CurrencyOptions & {
  value: string;
  onChange: (currency: string) => void;
  /** Names the field for screen readers and titles the list. */
  label?: string;
};

/** A field showing the chosen currency that opens a searchable list of all currencies. */
export function CurrencyPicker({
  value,
  onChange,
  label = strings.form.currency,
  hasRate = () => true,
  ...options
}: CurrencyPickerProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value} ${currencyName(value)}`}
        style={({ pressed }) => [
          styles.field,
          { backgroundColor: theme.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <ThemedText style={styles.code}>{value}</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.flex} numberOfLines={1}>
          {currencyName(value)}
        </ThemedText>
        <ThemedText themeColor="textSecondary">›</ThemedText>
      </Pressable>
      {!hasRate(value) && (
        <ThemedText type="small" themeColor="textSecondary">
          {strings.currency.noRateHint(value)}
        </ThemedText>
      )}
      <CurrencyListModal
        visible={open}
        title={label}
        value={value}
        hasRate={hasRate}
        {...options}
        onClose={() => setOpen(false)}
        onSelect={onChange}
      />
    </>
  );
}

type CurrencyListModalProps = CurrencyOptions & {
  visible: boolean;
  title: string;
  /** Marked with a check. */
  value?: string;
  onSelect: (currency: string) => void;
  onClose: () => void;
};

/** A sheet with a search box and every currency, grouped as `currencySections` orders them. */
export function CurrencyListModal({
  visible,
  title,
  value,
  onSelect,
  onClose,
  favourites = [],
  inUse = [],
  hasRate = () => true,
}: CurrencyListModalProps) {
  const theme = useTheme();
  const [query, setQuery] = useState('');

  const close = () => {
    onClose();
    setQuery('');
  };

  const sections = currencySections({ favourites, inUse, query, selected: value }).map(
    (section) => ({ title: strings.currency.sections[section.key], data: section.codes }),
  );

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
            <ThemedText style={{ color: theme.tint }}>{strings.form.cancel}</ThemedText>
          </Pressable>
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={strings.currency.searchPlaceholder}
          placeholderTextColor={theme.textSecondary}
          accessibilityLabel={strings.currency.searchPlaceholder}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          style={[styles.search, { color: theme.text, backgroundColor: theme.backgroundElement }]}
        />
        <SectionList
          sections={sections}
          keyExtractor={(code) => code}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          stickySectionHeadersEnabled={false}
          initialNumToRender={30}
          renderSectionHeader={({ section }) => (
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.sectionTitle}>
              {section.title}
            </ThemedText>
          )}
          renderItem={({ item: code }) => {
            const selected = code === value;
            return (
              <Pressable
                onPress={() => {
                  onSelect(code);
                  close();
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <ThemedText style={styles.code}>{code}</ThemedText>
                <ThemedText numberOfLines={1} style={styles.flex}>
                  {currencyName(code)}
                </ThemedText>
                {!hasRate(code) && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {strings.currency.noRate}
                  </ThemedText>
                )}
                {selected && <ThemedText style={{ color: theme.tint }}>✓</ThemedText>}
              </Pressable>
            );
          }}
          ItemSeparatorComponent={() => (
            <View style={[styles.separator, { backgroundColor: theme.separator }]} />
          )}
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary" style={styles.empty}>
              {strings.currency.noMatches}
            </ThemedText>
          }
          contentContainerStyle={styles.list}
        />
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
  },
  code: {
    fontWeight: 600,
    minWidth: 44,
  },
  flex: {
    flex: 1,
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
    paddingBottom: Spacing.three,
  },
  search: {
    fontSize: 16,
    marginHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
  },
  list: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.six,
  },
  sectionTitle: {
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two + Spacing.one,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
  },
  empty: {
    paddingTop: Spacing.four,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
});
