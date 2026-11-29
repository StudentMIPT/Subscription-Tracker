import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { CurrencyListModal, CurrencyPicker } from '@/components/currency-picker';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { setAppSetting, type AppSettings } from '@/db/settings';
import { useFormOptions } from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { currencyName } from '@/lib/currency';
import { formatMoney } from '@/lib/subscription';

const TOTALS_ROUNDING = ['whole', 'cents'] as const;
/** The sample amount the rounding chips show, in minor units. */
const SAMPLE_TOTAL = 123456;

/** Default currency, the totals currency and the ordered favourites, for the Settings tab. */
export function CurrencySettings({ settings }: { settings: AppSettings }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { currenciesInUse, hasRate } = useFormOptions();
  const [adding, setAdding] = useState(false);
  const favourites = settings.favouriteCurrencies;

  const saveFavourites = (next: string[]) => setAppSetting(db, 'favouriteCurrencies', next);

  const move = (index: number, by: -1 | 1) => {
    const next = [...favourites];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    saveFavourites(next);
  };

  return (
    <View style={styles.container}>
      <View style={styles.group}>
        <ThemedText type="smallBold">{strings.settings.defaultCurrency}</ThemedText>
        <CurrencyPicker
          label={strings.settings.defaultCurrency}
          value={settings.defaultCurrency}
          onChange={(currency) => setAppSetting(db, 'defaultCurrency', currency)}
          favourites={favourites}
          inUse={currenciesInUse}
          hasRate={hasRate}
        />
      </View>

      <View style={styles.group}>
        <ThemedText type="smallBold">{strings.settings.totalsCurrency}</ThemedText>
        <CurrencyPicker
          label={strings.settings.totalsCurrency}
          value={settings.totalsCurrency ?? settings.defaultCurrency}
          onChange={(currency) => setAppSetting(db, 'totalsCurrency', currency)}
          favourites={favourites}
          inUse={currenciesInUse}
          hasRate={hasRate}
        />
        <ThemedText type="small" themeColor="textSecondary">
          {strings.settings.totalsCurrencyHint}
        </ThemedText>
      </View>

      <View style={styles.group}>
        <ThemedText type="smallBold">{strings.settings.totalsRounding}</ThemedText>
        <ChoiceChips
          options={TOTALS_ROUNDING}
          value={settings.totalsCents ? 'cents' : 'whole'}
          onChange={(value) => setAppSetting(db, 'totalsCents', value === 'cents')}
          label={(option) =>
            formatMoney(SAMPLE_TOTAL, settings.totalsCurrency ?? settings.defaultCurrency, {
              whole: option === 'whole',
            })
          }
        />
      </View>

      <View style={styles.group}>
        <ThemedText type="smallBold">{strings.settings.favourites}</ThemedText>
        {favourites.length === 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            {strings.settings.noFavourites}
          </ThemedText>
        )}
        {favourites.map((currency, index) => (
          <View key={currency} style={styles.row}>
            <ThemedText style={styles.code}>{currency}</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.flex} numberOfLines={1}>
              {currencyName(currency)}
            </ThemedText>
            <IconButton
              label="↑"
              accessibilityLabel={strings.settings.moveUp(currency)}
              disabled={index === 0}
              onPress={() => move(index, -1)}
            />
            <IconButton
              label="↓"
              accessibilityLabel={strings.settings.moveDown(currency)}
              disabled={index === favourites.length - 1}
              onPress={() => move(index, 1)}
            />
            <IconButton
              label="✕"
              accessibilityLabel={strings.settings.removeFavourite(currency)}
              onPress={() => saveFavourites(favourites.filter((c) => c !== currency))}
            />
          </View>
        ))}
        <Pressable
          onPress={() => setAdding(true)}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.background },
            pressed && styles.pressed,
          ]}>
          <ThemedText style={{ color: theme.tint }}>{strings.settings.addFavourite}</ThemedText>
        </Pressable>
      </View>

      <CurrencyListModal
        visible={adding}
        title={strings.settings.addFavourite}
        inUse={currenciesInUse.filter((c) => !favourites.includes(c))}
        hasRate={hasRate}
        onClose={() => setAdding(false)}
        onSelect={(currency) => {
          if (!favourites.includes(currency)) saveFavourites([...favourites, currency]);
        }}
      />
    </View>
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
    gap: Spacing.four,
  },
  group: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  code: {
    fontWeight: 600,
    minWidth: 44,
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
