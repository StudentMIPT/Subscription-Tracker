import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { pickFile, shareFile } from '@/backup/files';
import { CategorySettings } from '@/components/category-settings';
import { ChoiceChips } from '@/components/choice-chips';
import { CurrencyPicker } from '@/components/currency-picker';
import { CurrencySettings } from '@/components/currency-settings';
import { PaymentMethodSettings } from '@/components/payment-method-settings';
import { ReminderSettings } from '@/components/reminder-settings';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BASE_CURRENCY, DEFAULT_RATES } from '@/constants/currency';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { exportFullBackup, restoreFullBackup } from '@/db/full-backup';
import { refreshLiveRates } from '@/db/live-rates';
import { DATABASE_VERSION } from '@/db/migrations';
import { setAppSetting, type CalendarAmounts } from '@/db/settings';
import { importSubscriptions, listSubscriptions, setCustomRate } from '@/db/subscriptions';
import {
  useAppSettings,
  useCategoryTree,
  useFormOptions,
  usePaymentMethods,
  useCustomRates,
  useLiveRates,
  useTotalsCurrency,
} from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { isSameSubscription, subscriptionsFromCsv, subscriptionsToCsv } from '@/lib/backup';
import {
  crossRate,
  parseRate,
  roundRate,
  rowRateCurrency,
  storedRateFor,
  withDefaultRates,
  type Rates,
} from '@/lib/currency';
import { fullBackupToJson, parseFullBackup, type FullBackup } from '@/lib/full-backup';
import { formatDay } from '@/lib/history';
import type { LiveRates } from '@/lib/live-rates';
import { toDateString } from '@/lib/subscription';

const CALENDAR_AMOUNTS: CalendarAmounts[] = ['original', 'converted'];

/** How many unreadable rows the import summary lists before "and N more". */
const MAX_LISTED_ERRORS = 5;

const ROW_AMOUNTS = ['both', 'paid'] as const;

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
  shown,
  custom,
  live,
  rates,
}: {
  currency: string;
  /** The row reads "1 `currency` in `shown`". */
  shown: string;
  custom: Rates;
  live: LiveRates | null;
  /** The rates in effect, per 1 USD. */
  rates: Rates;
}) {
  const db = useSQLiteContext();
  const theme = useTheme();
  // Rates are stored per 1 USD, so the row edits the rate of this currency, or of the shown one
  // on the USD row.
  const code = rowRateCurrency(currency, shown);
  const liveRate = live?.rates[code];
  // What applies when you haven't typed a rate: the downloaded one, else the built-in one.
  const fallback = liveRate ?? (DEFAULT_RATES[code] as number | undefined);
  const isCustom = custom[code] !== undefined;
  const rate = crossRate(rates, currency, shown);
  const fallbackRate =
    fallback === undefined ? undefined : crossRate({ ...rates, [code]: fallback }, currency, shown);
  const shownText = (value: number | undefined) =>
    value === undefined ? '' : String(roundRate(value));
  const [text, setText] = useState(shownText(rate));
  const [error, setError] = useState(false);
  const label = strings.settings.rateLabel(currency, shown);

  async function save() {
    const value = parseRate(text);
    const stored = value === null ? null : storedRateFor(currency, shown, value, rates);
    if (value === null || stored === null) {
      setError(true);
      return;
    }
    setError(false);
    // The field shows a rounded rate; leaving it as is keeps the exact one.
    if (text === shownText(rate)) return;
    await setCustomRate(
      db,
      stored.currency,
      text === shownText(fallbackRate) ? null : stored.perBase,
    );
  }

  async function reset() {
    setText(shownText(fallbackRate));
    setError(false);
    await setCustomRate(db, code, null);
  }

  return (
    <View style={styles.rateBlock}>
      <View style={styles.rateRow}>
        <View style={styles.flex}>
          <ThemedText>{label}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {isCustom
              ? strings.settings.rateCustom
              : liveRate !== undefined && live
                ? strings.settings.rateLive(formatDay(live.date))
                : fallback !== undefined
                  ? strings.settings.rateDefault
                  : strings.settings.rateMissing}
          </ThemedText>
        </View>
        {isCustom && fallback !== undefined && (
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
          accessibilityLabel={label}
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
  const { currenciesInUse, hasRate } = useFormOptions();
  const appSettings = useAppSettings();
  const totalsCurrency = useTotalsCurrency();
  const paymentMethods = usePaymentMethods();
  const shown = appSettings?.rateCurrency ?? appSettings?.defaultCurrency ?? BASE_CURRENCY;
  const rates = withDefaultRates(custom ?? {}, live?.rates);
  // Currencies with a default rate, plus any your subscriptions use or you set a rate for.
  const rateCurrencies = [
    ...new Set([...Object.keys(DEFAULT_RATES), ...currenciesInUse, ...Object.keys(custom ?? {})]),
  ]
    .filter((c) => c !== shown)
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

  const [pendingRestore, setPendingRestore] = useState<FullBackup | null>(null);
  const [backupMessage, setBackupMessage] = useState('');

  async function saveFullBackup() {
    setBusy(true);
    setBackupMessage('');
    try {
      const backup = await exportFullBackup(db);
      await shareFile(
        `subscriptions-backup-${toDateString(new Date())}.json`,
        fullBackupToJson(backup),
        'json',
      );
    } catch {
      setBackupMessage(strings.fullBackup.exportFailed);
    } finally {
      setBusy(false);
    }
  }

  async function pickFullBackup() {
    setBusy(true);
    setBackupMessage('');
    setPendingRestore(null);
    try {
      const text = await pickFile('json');
      if (text === null) return;
      const { backup, error } = parseFullBackup(text, DATABASE_VERSION);
      if (error !== null) setBackupMessage(error);
      else setPendingRestore(backup);
    } catch {
      setBackupMessage(strings.fullBackup.notBackup);
    } finally {
      setBusy(false);
    }
  }

  async function confirmRestore() {
    if (!pendingRestore) return;
    setBusy(true);
    try {
      await restoreFullBackup(db, pendingRestore);
      setBackupMessage(strings.fullBackup.restored);
    } catch {
      setBackupMessage(strings.fullBackup.restoreFailed);
    } finally {
      setPendingRestore(null);
      setBusy(false);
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
      await shareFile(
        `subscriptions-${toDateString(new Date())}.csv`,
        subscriptionsToCsv(subs),
        'csv',
      );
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
      const text = await pickFile('csv');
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

          <Section title={strings.list.settingsTitle} hint={strings.list.settingsHint}>
            {appSettings && (
              <ChoiceChips
                options={ROW_AMOUNTS}
                value={appSettings.rowConverted ? 'both' : 'paid'}
                onChange={(value) => setAppSetting(db, 'rowConverted', value === 'both')}
                label={(option) =>
                  option === 'paid'
                    ? strings.list.rowAmountPaid
                    : strings.list.rowAmountBoth(totalsCurrency)
                }
              />
            )}
          </Section>

          <Section title={strings.calendar.settingsTitle} hint={strings.calendar.settingsHint}>
            {appSettings && (
              <ChoiceChips
                options={CALENDAR_AMOUNTS}
                value={appSettings.calendarAmounts}
                onChange={(value) => setAppSetting(db, 'calendarAmounts', value)}
                label={(option) =>
                  option === 'original'
                    ? strings.calendar.amountsOriginal
                    : strings.calendar.amountsConverted(totalsCurrency)
                }
              />
            )}
          </Section>

          <Section title={strings.reminders.title} hint={strings.reminders.hint}>
            {appSettings && <ReminderSettings settings={appSettings.reminders} />}
          </Section>

          <Section title={strings.categories.title} hint={strings.categories.hint}>
            <CategorySettings tree={categories} />
          </Section>

          <Section title={strings.paymentMethods.title} hint={strings.paymentMethods.hint}>
            <PaymentMethodSettings methods={paymentMethods} />
          </Section>

          <Section title={strings.fullBackup.title} hint={strings.fullBackup.hint}>
            <Button
              label={busy ? strings.settings.working : strings.fullBackup.export}
              onPress={saveFullBackup}
              disabled={busy}
            />
            <Button label={strings.fullBackup.restore} onPress={pickFullBackup} disabled={busy} />
            {pendingRestore && (
              <View style={styles.confirm} accessibilityLiveRegion="polite">
                <ThemedText type="small">
                  {strings.fullBackup.confirm(
                    formatDay(pendingRestore.exportedAt.slice(0, 10)),
                    pendingRestore.tables.subscriptions?.length ?? 0,
                  )}
                </ThemedText>
                <Button
                  label={strings.fullBackup.replace}
                  onPress={confirmRestore}
                  disabled={busy}
                />
                <Button
                  label={strings.fullBackup.cancel}
                  onPress={() => setPendingRestore(null)}
                  disabled={busy}
                />
              </View>
            )}
            {backupMessage !== '' && (
              <ThemedText type="small" accessibilityLiveRegion="polite">
                {backupMessage}
              </ThemedText>
            )}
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
            {appSettings && (
              <View style={styles.rateBlock}>
                <ThemedText type="smallBold">{strings.settings.rateCurrency}</ThemedText>
                <CurrencyPicker
                  label={strings.settings.rateCurrency}
                  value={shown}
                  onChange={(currency) => setAppSetting(db, 'rateCurrency', currency)}
                  favourites={appSettings.favouriteCurrencies}
                  inUse={currenciesInUse}
                  hasRate={hasRate}
                />
              </View>
            )}
            {custom &&
              rateCurrencies.map((currency) => (
                <RateRow
                  // Remount when the rates behind the row change so the field shows them.
                  key={`${currency}-${shown}-${live?.fetchedAt ?? ''}-${custom[shown] ?? ''}`}
                  currency={currency}
                  shown={shown}
                  custom={custom}
                  live={live}
                  rates={rates}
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
  confirm: {
    gap: Spacing.two,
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
