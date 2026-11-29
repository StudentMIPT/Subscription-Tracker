import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChartCard, chartTitle, type ChartContext } from '@/components/analytics-chart';
import { AnalyticsFilter } from '@/components/analytics-filter';
import { ChartBuilder } from '@/components/chart-builder';
import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  BottomTabInset,
  MaxContentWidth,
  SeriesColors,
  Spacing,
  TopTabInset,
} from '@/constants/theme';
import { DEFAULT_CHART_SETTINGS, setAppSetting, type ChartSettings } from '@/db/settings';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePastRateSync } from '@/hooks/use-past-rate-sync';
import {
  useAppSettings,
  useLedgerInputs,
  usePaymentMethods,
  useRateHistory,
  useFormatTotal,
  useRates,
  useTotalsCurrency,
} from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { strings } from '@/i18n/en';
import {
  filterChoices,
  isFilterOn,
  matchesFilter,
  periodRange,
  spendingSummary,
  type AmountMode,
  type ChargeFilter,
} from '@/lib/analytics';
import {
  builtInChart,
  defaultCharts,
  isTimeAxis,
  missingBuiltIns,
  moveChart,
  newChart,
  MAX_PLANNED_MONTHS,
  type ChartDef,
} from '@/lib/charts';
import { inCurrency } from '@/lib/currency';
import { buildLedger, type Charge } from '@/lib/ledger';
import { missingRateDates } from '@/lib/live-rates';
import { makeConverter } from '@/lib/rate-history';
import { monthlyTotalMinor, toDateString } from '@/lib/subscription';

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={styles.tileValue}>
        {value}
      </ThemedText>
      {note !== undefined && (
        <ThemedText type="small" themeColor="textSecondary">
          {note}
        </ThemedText>
      )}
    </View>
  );
}

const MODES: AmountMode[] = ['paid', 'spread'];

export default function AnalyticsScreen() {
  const db = useSQLiteContext();
  const inputs = useLedgerInputs();
  const rates = useRates();
  const history = useRateHistory();
  const currency = useTotalsCurrency();
  const settings = useAppSettings();
  const formatTotal = useFormatTotal();
  const paymentMethods = usePaymentMethods();
  const countries = new Map(paymentMethods.map((m) => [m.name, m.country]));
  const countryOf = (method: string) => countries.get(method) ?? '';
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // Kept here too so a tap answers at once; every change is also saved for next time.
  const [chartChoice, setChartChoice] = useState<ChartSettings | null>(null);
  const [chartsChoice, setChartsChoice] = useState<ChartDef[] | null>(null);
  const [editing, setEditing] = useState<{ def: ChartDef; isNew: boolean } | null>(null);
  const chart = chartChoice ?? settings?.analyticsChart ?? DEFAULT_CHART_SETTINGS;
  const { mode } = chart;
  const charts =
    chartsChoice ?? settings?.analyticsCharts ?? defaultCharts(settings?.analyticsChart);
  const updateChart = (patch: Partial<ChartSettings>) => {
    const next = { ...chart, ...patch };
    setChartChoice(next);
    setAppSetting(db, 'analyticsChart', next);
  };
  const setCharts = (next: ChartDef[]) => {
    setChartsChoice(next);
    setAppSetting(db, 'analyticsCharts', next);
  };
  const replaceChart = (def: ChartDef) => {
    const index = charts.findIndex((c) => c.id === def.id);
    setCharts(index === -1 ? [...charts, def] : charts.map((c) => (c.id === def.id ? def : c)));
  };
  const setMode = (value: AmountMode) => updateChart({ mode: value });

  const today = useToday();
  const todayKey = toDateString(today);

  // Every charge up to the end of the planned months, so the current month includes charges still
  // ahead. The React Compiler memoizes these, so they rerun only when their inputs change.
  const allCharges = inputs
    ? buildLedger(
        inputs,
        today,
        new Date(today.getFullYear(), today.getMonth() + 1 + MAX_PLANNED_MONTHS, 1),
      )
    : [];
  // The Filter at the top narrows everything on the screen to the charges that match.
  const fallbacks = strings.analytics.fallbacks;
  const filtered = isFilterOn(chart.filter);
  const passes = (c: Charge) => matchesFilter(c, chart.filter, fallbacks, countryOf);
  const charges = filtered ? allCharges.filter(passes) : allCharges;
  const setFilter = (filter: ChargeFilter) => updateChart({ filter });
  const missing = missingRateDates(
    charges.map((c) => c.date),
    todayKey,
    new Set(history.map((h) => h.date)),
  );
  const loadingRates = usePastRateSync(missing);
  const convert = makeConverter(history, rates, currency, todayKey);
  const summary = spendingSummary(charges, convert, today, mode);

  if (inputs === null) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  // A subscription counts toward "per month now" when its current plan would pass the filter.
  const stored = inputs
    .map((input) => input.subscription)
    .filter(
      (sub) =>
        !filtered ||
        passes({
          subscriptionId: sub.id,
          name: sub.name,
          date: todayKey,
          amountMinor: sub.amountMinor,
          currency: sub.currency,
          category: sub.category,
          subcategory: sub.subcategory,
          paymentMethod: sub.paymentMethod,
          billingCount: sub.billingCount,
          billingUnit: sub.billingUnit,
          logged: false,
        }),
    );
  const subscriptions = inCurrency(stored, rates, currency);
  const monthly = monthlyTotalMinor(subscriptions);
  if (!filtered && monthly === 0 && summary.last12Minor === 0) {
    return <EmptyState title={strings.analytics.title} message={strings.analytics.emptyMessage} />;
  }

  const money = (minor: number) => formatTotal(minor, currency);
  const palette = SeriesColors[scheme];
  const change =
    summary.previous12Minor === null
      ? null
      : Math.round(
          ((summary.last12Minor - summary.previous12Minor) / summary.previous12Minor) * 100,
        );
  const context: ChartContext = {
    charges,
    convert,
    today,
    screenMode: mode,
    fallbacks,
    countryOf,
    money,
    palette,
    // Custom periods reach from the first charge to the last planned month.
    firstMonth: periodRange('all', today, charges).from,
    lastMonth: new Date(today.getFullYear(), today.getMonth() + MAX_PLANNED_MONTHS, 1),
  };
  const choices = filterChoices(allCharges, fallbacks, countryOf);
  const deletedBuiltIns = missingBuiltIns(charts);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.total}>
            <ThemedText type="subtitle">{strings.analytics.title}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {strings.analytics.inCurrency(currency)}
            </ThemedText>
          </View>

          <AnalyticsFilter filter={chart.filter} choices={choices} onChange={setFilter} />

          <View style={styles.total}>
            <ThemedText type="subtitle">{money(monthly)}</ThemedText>
            <ThemedText themeColor="textSecondary">
              {strings.analytics.perMonth} · {strings.analytics.perYear(money(monthly * 12))}
            </ThemedText>
          </View>

          <View style={styles.total}>
            <ChoiceChips
              options={MODES}
              value={mode}
              onChange={setMode}
              label={(m) => strings.analytics.modes[m]}
            />
            <ThemedText type="small" themeColor="textSecondary">
              {strings.analytics.modeHint[mode]}
            </ThemedText>
          </View>

          <View style={styles.tiles}>
            <Tile label={strings.analytics.thisMonth} value={money(summary.thisMonthMinor)} />
            <Tile label={strings.analytics.average} value={money(summary.averageMinor)} />
            <Tile label={strings.analytics.last12} value={money(summary.last12Minor)} />
            <Tile
              label={strings.analytics.vsBefore}
              value={change === null ? '—' : strings.analytics.change(change)}
              note={change === null ? strings.analytics.noComparison : undefined}
            />
          </View>

          {charts.map((def, i) => (
            <ChartCard
              key={def.id}
              def={def}
              context={context}
              first={i === 0}
              last={i === charts.length - 1}
              loadingRates={loadingRates && isTimeAxis(def.x)}
              onChange={replaceChart}
              onEdit={() => setEditing({ def, isNew: false })}
              onMove={(by) => setCharts(moveChart(charts, i, by))}
              onDelete={() => setCharts(charts.filter((c) => c.id !== def.id))}
            />
          ))}

          <View style={styles.actions}>
            <Pressable
              onPress={() =>
                setEditing({ def: newChart(`chart-${Date.now().toString(36)}`), isNew: true })
              }
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.newChart,
                { borderColor: palette.series[0] },
                pressed && styles.pressed,
              ]}>
              <ThemedText type="small" style={{ color: palette.series[0] }}>
                {strings.analytics.charts.newChart}
              </ThemedText>
            </Pressable>
            {deletedBuiltIns.map((kind) => (
              <Pressable
                key={kind}
                onPress={() => setCharts([...charts, builtInChart(kind)])}
                accessibilityRole="button"
                hitSlop={Spacing.two}>
                <ThemedText type="small" style={{ color: palette.series[0] }}>
                  {strings.analytics.charts.bringBack(chartTitle(builtInChart(kind)))}
                </ThemedText>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
      {editing && (
        <ChartBuilder
          initial={editing.def}
          isNew={editing.isNew}
          context={context}
          choices={choices}
          onSave={(def) => {
            replaceChart(def);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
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
  total: {
    gap: Spacing.half,
  },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    gap: Spacing.half,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  tileValue: {
    fontSize: 18,
  },
  actions: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  newChart: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  pressed: {
    opacity: 0.6,
  },
});
