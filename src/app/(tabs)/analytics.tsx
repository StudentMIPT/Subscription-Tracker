import { useSQLiteContext } from 'expo-sqlite';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
import { AnalyticsFilter } from '@/components/analytics-filter';
import { ChartGroupsSheet } from '@/components/chart-groups-sheet';
import { SelectField } from '@/components/select-field';
import { ChartLegend, SpendingChart, type ChartGroup } from '@/components/spending-chart';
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
  useRates,
  useTotalsCurrency,
} from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { strings } from '@/i18n/en';
import {
  chargeGroup,
  filterChoices,
  isFilterOn,
  matchesFilter,
  GROUP_BY_OPTIONS,
  monthKey,
  periodRange,
  spendingByMonth,
  TOTALS_PERIODS,
  spendingSummary,
  chartGroupKeys,
  groupTotals,
  withoutGroups,
  type AmountMode,
  type ChargeFilter,
  type GroupBy,
  type TotalsPeriod,
} from '@/lib/analytics';
import { inCurrency } from '@/lib/currency';
import { buildLedger, type Charge } from '@/lib/ledger';
import { missingRateDates } from '@/lib/live-rates';
import { makeConverter } from '@/lib/rate-history';
import { formatMoney, monthlyTotalMinor, toDateString } from '@/lib/subscription';

function Bar({ label, value, fraction }: { label: string; value: string; fraction: number }) {
  const theme = useTheme();
  return (
    <View style={styles.barRow}>
      <View style={styles.barLabels}>
        <ThemedText type="small" numberOfLines={1} style={styles.flex}>
          {label}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {value}
        </ThemedText>
      </View>
      <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: theme.tint, width: `${Math.max(fraction, 0.01) * 100}%` },
          ]}
        />
      </View>
    </View>
  );
}

function Section({
  title,
  help,
  children,
}: {
  title: string;
  /** Tips shown under the title when you tap "?" at the top right. */
  help?: string[];
  children: ReactNode;
}) {
  const theme = useTheme();
  const [showHelp, setShowHelp] = useState(false);
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.sectionHeader}>
        <ThemedText type="smallBold" themeColor="textSecondary" style={styles.flex}>
          {title}
        </ThemedText>
        {help && (
          <Pressable
            onPress={() => setShowHelp((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={strings.analytics.helpLabel(title)}
            accessibilityState={{ expanded: showHelp }}
            hitSlop={Spacing.two}
            style={({ pressed }) => [
              styles.helpButton,
              {
                backgroundColor: showHelp ? theme.tint : 'transparent',
                borderColor: theme.tint,
              },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={{ color: showHelp ? theme.onTint : theme.tint }}>
              ?
            </ThemedText>
          </Pressable>
        )}
      </View>
      {help && showHelp && (
        <View style={[styles.help, { backgroundColor: theme.background }]}>
          {help.map((line) => (
            <ThemedText key={line} type="small" themeColor="textSecondary">
              {line}
            </ThemedText>
          ))}
        </View>
      )}
      {children}
    </View>
  );
}

/** "‹  Mar 2025  ›": a month you step back and forth, within `min` and `max`. */
function MonthStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: Date;
  min: Date;
  max: Date;
  onChange: (month: Date) => void;
}) {
  const theme = useTheme();
  const step = (by: number) => onChange(new Date(value.getFullYear(), value.getMonth() + by, 1));
  const name = value.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const arrow = (by: number, disabled: boolean, text: string, a11y: string) => (
    <Pressable
      onPress={() => step(by)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={Spacing.two}
      style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}>
      <ThemedText style={{ color: disabled ? theme.textSecondary : theme.tint }}>{text}</ThemedText>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.stepLabel}>
        {label}
      </ThemedText>
      {arrow(-1, value <= min, '‹', strings.analytics.totals.earlier(label))}
      <ThemedText style={styles.stepValue}>{name}</ThemedText>
      {arrow(1, value >= max, '›', strings.analytics.totals.later(label))}
    </View>
  );
}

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

const REST = '__rest__';
const MODES: AmountMode[] = ['paid', 'spread'];
/** Planned months shown after the current one in Spent per month. */
const AHEAD_MONTHS = 6;
/** The current month's bar: the last of the 12 months up to now. */
const THIS_MONTH = 11;
/** Rows in Total spent before "Show all". */
const TOTALS_ROWS = 8;

export default function AnalyticsScreen() {
  const db = useSQLiteContext();
  const inputs = useLedgerInputs();
  const rates = useRates();
  const history = useRateHistory();
  const currency = useTotalsCurrency();
  const settings = useAppSettings();
  const paymentMethods = usePaymentMethods();
  const countries = new Map(paymentMethods.map((m) => [m.name, m.country]));
  const countryOf = (method: string) => countries.get(method) ?? '';
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  // Kept here too so a tap answers at once; every change is also saved for next time.
  const [chartChoice, setChartChoice] = useState<ChartSettings | null>(null);
  const [selected, setSelected] = useState(THIS_MONTH);
  const [choosing, setChoosing] = useState(false);
  const [allTotals, setAllTotals] = useState(false);
  const chart = chartChoice ?? settings?.analyticsChart ?? DEFAULT_CHART_SETTINGS;
  const { mode, groupBy } = chart;
  const hidden = new Set(chart.hidden[groupBy] ?? []);
  const excluded = new Set(chart.excluded[groupBy] ?? []);
  const setExcluded = (key: string, out: boolean) => {
    const next = new Set(excluded);
    if (out) next.add(key);
    else next.delete(key);
    updateChart({ excluded: { ...chart.excluded, [groupBy]: [...next] } });
  };
  const updateChart = (patch: Partial<ChartSettings>) => {
    const next = { ...chart, ...patch };
    setChartChoice(next);
    setAppSetting(db, 'analyticsChart', next);
  };
  const setMode = (value: AmountMode) => updateChart({ mode: value });
  const setTotalsGroupBy = (value: GroupBy) =>
    updateChart({ totals: { ...chart.totals, groupBy: value } });
  const setTotalsPeriod = (value: TotalsPeriod) =>
    updateChart({ totals: { ...chart.totals, period: value } });
  const setGroupBy = (value: GroupBy) => updateChart({ groupBy: value });
  const setPicked = (keys: string[] | undefined) => {
    const picked = { ...chart.picked };
    if (keys === undefined) delete picked[groupBy];
    else picked[groupBy] = keys;
    updateChart({ picked });
  };
  const toggleGroup = (key: string) => {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    updateChart({ hidden: { ...chart.hidden, [groupBy]: [...next] } });
  };

  const today = useToday();
  const todayKey = toDateString(today);

  // Every charge up to the end of the planned months, so the current month includes charges still
  // ahead. The React Compiler memoizes these, so they rerun only when their inputs change.
  const allCharges = inputs
    ? buildLedger(
        inputs,
        today,
        new Date(today.getFullYear(), today.getMonth() + 1 + AHEAD_MONTHS, 1),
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
  const labels = new Map<string, string>();
  const summary = spendingSummary(
    charges,
    convert,
    today,
    mode,
    (c) => {
      const group = chargeGroup(c, groupBy, strings.analytics.fallbacks, countryOf);
      labels.set(group.key, group.label);
      return group.key;
    },
    AHEAD_MONTHS,
  );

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

  const money = (minor: number) => formatMoney(minor, currency);
  const palette = SeriesColors[scheme];
  const series = [...summary.months, ...summary.ahead];
  // What is left once the groups you took off the chart are gone; they aren't in Everything else.
  const included = withoutGroups(series, (key) => excluded.has(key));
  // Colours follow the biggest groups over the whole chart, so switching mode or hiding a group
  // doesn't repaint the others.
  const picked = chart.picked[groupBy];
  const groups: ChartGroup[] = chartGroupKeys(included, picked, palette.series.length).map(
    (key, i) => ({
      key,
      label: labels.get(key) ?? key,
      color: palette.series[i],
    }),
  );
  const rest: ChartGroup = {
    key: REST,
    label: strings.analytics.everythingElse,
    color: palette.rest,
  };
  const listed = new Set(groups.map((g) => g.key));
  const hasRest = included.some((m) =>
    Object.keys(m.groups).some((k) => !listed.has(k) && m.groups[k] > 0),
  );
  const legend = hasRest ? [...groups, rest] : groups;
  const isHidden = (key: string) => hidden.has(listed.has(key) ? key : REST);
  const shown = withoutGroups(included, isHidden);

  const index = Math.min(selected, series.length - 1);
  const month = shown[index];
  const isAhead = index > THIS_MONTH;
  const monthName = month.month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const monthParts = Object.entries(month.groups)
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1]);
  const hiddenInMonth = series[index].totalMinor - month.totalMinor;
  const colorOf = (key: string) => groups.find((g) => g.key === key)?.color ?? palette.rest;

  const change =
    summary.previous12Minor === null
      ? null
      : Math.round(
          ((summary.last12Minor - summary.previous12Minor) / summary.previous12Minor) * 100,
        );

  // Total spent: every charge in the chosen period, added up per group.
  const totalsRange = periodRange(chart.totals.period, today, charges, chart.totals);
  const totalsFrom = totalsRange.from;
  const totalsTo = new Date(
    totalsFrom.getFullYear(),
    totalsFrom.getMonth() + totalsRange.months - 1,
    1,
  );
  // Custom periods reach from the first charge to the last planned month.
  const firstMonth = periodRange('all', today, charges).from;
  const lastMonth = new Date(today.getFullYear(), today.getMonth() + AHEAD_MONTHS, 1);
  const setCustom = (from: Date, to: Date) =>
    updateChart({ totals: { ...chart.totals, from: monthKey(from), to: monthKey(to) } });
  const shortMonth = (date: Date) =>
    date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const totalsLabels = new Map<string, string>();
  const totalsRows = groupTotals(
    spendingByMonth(charges, convert, {
      from: totalsFrom,
      months: totalsRange.months,
      mode,
      groupOf: (c) => {
        const group = chargeGroup(c, chart.totals.groupBy, strings.analytics.fallbacks, countryOf);
        totalsLabels.set(group.key, group.label);
        return group.key;
      },
    }),
  );
  const totalsSum = totalsRows.reduce((sum, row) => sum + row.totalMinor, 0);
  const totalsShown = allTotals ? totalsRows : totalsRows.slice(0, TOTALS_ROWS);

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

          <AnalyticsFilter
            filter={chart.filter}
            choices={filterChoices(allCharges, fallbacks, countryOf)}
            onChange={setFilter}
          />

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

          <Section title={strings.analytics.perMonthChart} help={strings.analytics.perMonthHelp}>
            <SelectField
              label={strings.analytics.groupByLabel}
              options={GROUP_BY_OPTIONS}
              value={groupBy}
              onChange={setGroupBy}
              optionLabel={(g) => strings.analytics.groupBy[g]}
            />
            <SpendingChart
              months={shown}
              firstAhead={THIS_MONTH + 1}
              groups={groups}
              rest={rest}
              selected={index}
              onSelect={setSelected}
            />
            <ChartLegend
              groups={legend}
              hidden={hidden}
              onToggle={toggleGroup}
              chooseLabel={strings.analytics.choose.button[groupBy]}
              onChoose={() => setChoosing(true)}
            />
            <ChartGroupsSheet
              visible={choosing}
              title={strings.analytics.choose.title[groupBy]}
              groups={groupTotals(series).map((g) => ({
                ...g,
                label: labels.get(g.key) ?? g.key,
              }))}
              shown={groups.map((g) => g.key)}
              automatic={picked === undefined}
              excluded={excluded}
              onExclude={setExcluded}
              colors={palette.series}
              restColor={palette.rest}
              money={money}
              onChange={setPicked}
              onClose={() => setChoosing(false)}
            />
            <View style={styles.monthDetails}>
              <ThemedText type="smallBold">
                {strings.analytics.monthTotal(
                  isAhead ? strings.analytics.planned(monthName) : monthName,
                  money(month.totalMinor),
                )}
              </ThemedText>
              {hiddenInMonth > 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  {strings.analytics.hiddenAmount(money(hiddenInMonth))}
                </ThemedText>
              )}
              {monthParts.length === 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  {isAhead ? strings.analytics.nothingPlanned : strings.analytics.nothingThisMonth}
                </ThemedText>
              )}
              {monthParts.map(([key, amount]) => (
                <View key={key} style={styles.partRow}>
                  <View style={[styles.swatch, { backgroundColor: colorOf(key) }]} />
                  <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                    {labels.get(key) ?? key}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {money(amount)}
                  </ThemedText>
                </View>
              ))}
            </View>
            {loadingRates && (
              <ThemedText type="small" themeColor="textSecondary">
                {strings.analytics.loadingRates}
              </ThemedText>
            )}
          </Section>

          <Section title={strings.analytics.totals.title}>
            <ChoiceChips
              options={TOTALS_PERIODS}
              value={chart.totals.period}
              onChange={setTotalsPeriod}
              label={(p) => strings.analytics.totals.periods[p]}
            />
            {chart.totals.period === 'custom' && (
              <View style={styles.steppers}>
                <MonthStepper
                  label={strings.analytics.totals.from}
                  value={totalsFrom}
                  min={firstMonth}
                  max={totalsTo}
                  onChange={(month) => setCustom(month, totalsTo)}
                />
                <MonthStepper
                  label={strings.analytics.totals.to}
                  value={totalsTo}
                  min={totalsFrom}
                  max={lastMonth}
                  onChange={(month) => setCustom(totalsFrom, month)}
                />
              </View>
            )}
            <SelectField
              label={strings.analytics.totals.groupByLabel}
              options={GROUP_BY_OPTIONS}
              value={chart.totals.groupBy}
              onChange={setTotalsGroupBy}
              optionLabel={(g) => strings.analytics.groupBy[g]}
            />
            <ThemedText type="smallBold">
              {chart.totals.period === 'custom'
                ? strings.analytics.totals.sumBetween(
                    money(totalsSum),
                    shortMonth(totalsFrom),
                    shortMonth(totalsTo),
                  )
                : strings.analytics.totals.sum(money(totalsSum), shortMonth(totalsFrom))}
            </ThemedText>
            {totalsRows.length === 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {strings.analytics.totals.empty}
              </ThemedText>
            )}
            {totalsShown.map((row) => (
              <Bar
                key={row.key}
                label={totalsLabels.get(row.key) ?? row.key}
                value={strings.analytics.totals.row(
                  money(row.totalMinor),
                  Math.round((row.totalMinor / totalsSum) * 100),
                )}
                fraction={row.totalMinor / totalsRows[0].totalMinor}
              />
            ))}
            {totalsRows.length > TOTALS_ROWS && (
              <Pressable
                onPress={() => setAllTotals((value) => !value)}
                accessibilityRole="button"
                hitSlop={Spacing.two}>
                <ThemedText type="small" style={{ color: palette.series[0] }}>
                  {allTotals
                    ? strings.analytics.totals.showFewer
                    : strings.analytics.totals.showAll(totalsRows.length)}
                </ThemedText>
              </Pressable>
            )}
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
  steppers: {
    gap: Spacing.one,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  stepLabel: {
    width: 44,
  },
  stepButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    minWidth: 96,
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  helpButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  help: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
  card: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  barRow: {
    gap: Spacing.one,
  },
  barLabels: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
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
  monthDetails: {
    gap: Spacing.one,
  },
  partRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
});
