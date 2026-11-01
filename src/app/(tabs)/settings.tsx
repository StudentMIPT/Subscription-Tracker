import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pickCsv, shareCsv } from '@/backup/files';
import { CategorySettings } from '@/components/category-settings';
import { CurrencySettings } from '@/components/currency-settings';
import { PaymentMethodSettings } from '@/components/payment-method-settings';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BASE_CURRENCY, DEFAULT_RATES } from '@/constants/currency';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { refreshLiveRates } from '@/db/live-rates';
import { importSubscriptions, listSubscriptions, setCustomRate } from '@/db/subscriptions';
import {
  useAppSettings,
  useCategoryTree,
  useFormOptions,
  usePaymentMethods,
  useCustomRates,
  useLiveRates,
} from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { isSameSubscription, subscriptionsFromCsv, subscriptionsToCsv } from '@/lib/backup';
import { parseRate } from '@/lib/currency';
import { formatDay } from '@/lib/history';
import type { LiveRates } from '@/lib/live-rates';
import { toDateString } from '@/lib/subscription';

/** How many unreadable rows the import summary lists before "and N more". */
const MAX_LISTED_ERRORS = 5;

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {hint}
      </ThemedText>
      {children}
    </View>
  );
}

function RateRow({
  currency,
  custom,
  live,
}: {
  currency: string;
  custom: number | undefined;
  live: LiveRates | null;
}) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const liveRate = live?.rates[currency];
  // What applies when you haven't typed a rate: the downloaded one, else the built-in one.
  const fallback = liveRate ?? (DEFAULT_RATES[currency] as number | undefined);
  const rate = custom ?? fallback;
  const [text, setText] = useState(rate === undefined ? '' : String(rate));
  const [error, setError] = useState(false);

  async function save() {
    const value = parseRate(text);
    if (value === null) {
      setError(true);
      return;
    }
    setError(false);
    await setCustomRate(db, currency, value === fallback ? null : value);
  }

  async function reset() {
    setText(fallback === undefined ? '' : String(fallback));
    setError(false);
    await setCustomRate(db, currency, null);
  }

  return (
    <View style={styles.rateBlock}>
      <View style={styles.rateRow}>
        <View style={styles.flex}>
          <ThemedText>{strings.settings.rateLabel(BASE_CURRENCY, currency)}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {custom !== undefined
              ? strings.settings.rateCustom
              : liveRate !== undefined && live
                ? strings.settings.rateLive(formatDay(live.date))
                : fallback !== undefined
                  ? strings.settings.rateDefault
                  : strings.settings.rateMissing}
          </ThemedText>
        </View>
        {custom !== undefined && fallback !== undefined && (
          <Pressable onPress={reset} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {strings.settings.rateReset}
            </ThemedText>
          </Pressable>
        )}
        <TextInput
          value={text}
          onChangeText={setText}
          onBlur={save}
          keyboardType="decimal-pad"
          returnKeyType="done"
          accessibilityLabel={strings.settings.rateLabel(BASE_CURRENCY, currency)}
          style={[styles.rateInput, { color: theme.text, backgroundColor: theme.background }]}
        />
      </View>
      {error && (
        <ThemedText type="small" themeColor="danger">
          {strings.settings.rateError}
        </ThemedText>
      )}
    </View>
  );
}

function Button({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.background },
        (pressed || disabled) && styles.pressed,
      ]}>
      <ThemedText style={{ color: theme.tint }}>{label}</ThemedText>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const custom = useCustomRates();
  const live = useLiveRates();
  const [ratesBusy, setRatesBusy] = useState(false);
  const [ratesFailed, setRatesFailed] = useState(false);
  const categories = useCategoryTree();
  const { currenciesInUse } = useFormOptions();
  const appSettings = useAppSettings();
  const paymentMethods = usePaymentMethods();
  // Currencies with a default rate, plus any your subscriptions use or you set a rate for.
  const rateCurrencies = [
    ...new Set([...Object.keys(DEFAULT_RATES), ...currenciesInUse, ...Object.keys(custom ?? {})]),
  ]
    .filter((c) => c !== BASE_CURRENCY)
    .sort();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string[]>([]);

  async function updateRates() {
    setRatesBusy(true);
    setRatesFailed(false);
    try {
      await refreshLiveRates(db);
    } catch {
      setRatesFailed(true);
    } finally {
      setRatesBusy(false);
    }
  }

  async function exportCsv() {
    setBusy(true);
    setMessage([]);
    try {
      const subs = await listSubscriptions(db);
      if (subs.length === 0) {
        setMessage([strings.settings.exportEmpty]);
        return;
      }
      await shareCsv(`subscriptions-${toDateString(new Date())}.csv`, subscriptionsToCsv(subs));
    } catch {
      setMessage([strings.settings.exportFailed]);
    } finally {
      setBusy(false);
    }
  }

  async function importCsv() {
    setBusy(true);
    setMessage([]);
    try {
      const text = await pickCsv();
      if (text === null) return;
      const { items, errors } = subscriptionsFromCsv(text, categories[0]?.name ?? 'Other');
      const existing = await listSubscriptions(db);
      // Importing the same backup twice, or a file with repeated rows, adds each one only once.
      const fresh: typeof items = [];
      for (const item of items) {
        const known = [...existing, ...fresh].some((other) => isSameSubscription(item, other));
        if (!known) fresh.push(item);
      }
      await importSubscriptions(db, fresh);

      const lines = [strings.settings.imported(fresh.length)];
      const duplicates = items.length - fresh.length;
      if (duplicates > 0) lines.push(strings.settings.skippedDuplicates(duplicates));
      if (errors.length > 0) {
        lines.push(strings.settings.skippedErrors(errors.length));
        errors
          .slice(0, MAX_LISTED_ERRORS)
          .forEach((e) => lines.push(strings.settings.errorLine(e.line, e.message)));
        if (errors.length > MAX_LISTED_ERRORS) {
          lines.push(strings.settings.moreErrors(errors.length - MAX_LISTED_ERRORS));
        }
      }
      setMessage(lines);
    } catch {
      setMessage([strings.settings.importFailed]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets>
          <ThemedText type="subtitle">{strings.settings.title}</ThemedText>

          <Section title={strings.settings.currencies} hint={strings.settings.currenciesHint}>
            {appSettings && <CurrencySettings settings={appSettings} />}
          </Section>

          <Section title={strings.categories.title} hint={strings.categories.hint}>
            <CategorySettings tree={categories} />
          </Section>

          <Section title={strings.paymentMethods.title} hint={strings.paymentMethods.hint}>
            <PaymentMethodSettings methods={paymentMethods} />
          </Section>

          <Section title={strings.settings.backup} hint={strings.settings.backupHint}>
            <Button
              label={busy ? strings.settings.working : strings.settings.export}
              onPress={exportCsv}
              disabled={busy}
            />
            <Button label={strings.settings.import} onPress={importCsv} disabled={busy} />
            {message.length > 0 && (
              <View accessibilityLiveRegion="polite">
                {message.map((line, index) => (
                  <ThemedText key={index} type="small">
                    {line}
                  </ThemedText>
                ))}
              </View>
            )}
          </Section>

          <Section title={strings.settings.rates} hint={strings.settings.ratesHint(BASE_CURRENCY)}>
            <ThemedText type="small" accessibilityLiveRegion="polite">
              {ratesFailed
                ? strings.settings.liveRatesFailed
                : live
                  ? strings.settings.liveRatesFrom(formatDay(live.date))
                  : strings.settings.liveRatesNone}
            </ThemedText>
            <Button
              label={ratesBusy ? strings.settings.working : strings.settings.liveRatesUpdate}
              onPress={updateRates}
              disabled={ratesBusy}
            />
            {custom &&
              rateCurrencies.map((currency) => (
                <RateRow
                  // Remount when new rates arrive so the field shows them.
                  key={`${currency}-${live?.fetchedAt ?? ''}`}
                  currency={currency}
                  custom={custom[currency]}
                  live={live}
                />
              ))}
          </Section>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
  },
  content: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingTop: TopTabInset + Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  card: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  rateBlock: {
    gap: Spacing.one,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  rateInput: {
    width: 96,
    fontSize: 16,
    textAlign: 'right',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: Spacing.two,
  },
  button: {
    alignItems: 'center',
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: Spacing.two + Spacing.one,
  },
  pressed: {
    opacity: 0.5,
  },
});
