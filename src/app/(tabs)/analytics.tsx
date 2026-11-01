import { useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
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
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePastRateSync } from '@/hooks/use-past-rate-sync';
import {
  useLedgerInputs,
  useRateHistory,
  useRates,
  useTotalsCurrency,
} from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import {
  mostExpensive,
  spendingSummary,
  topGroups,
  totalsByCategory,
  upcomingByMonth,
  type AmountMode,
} from '@/lib/analytics';
import { inCurrency } from '@/lib/currency';
import { buildLedger } from '@/lib/ledger';
import { missingRateDates } from '@/lib/live-rates';
import { makeConverter } from '@/lib/rate-history';
import { formatMoney, monthlyCostMinor, monthlyTotalMinor, toDateString } from '@/lib/subscription';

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

function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {title}
      </ThemedText>
      {children}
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

export default function AnalyticsScreen() {
  const inputs = useLedgerInputs();
  const rates = useRates();
  const history = useRateHistory();
  const currency = useTotalsCurrency();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [mode, setMode] = useState<AmountMode>('paid');
  const [selected, setSelected] = useState(11);

  const today = new Date();
  const todayKey = toDateString(today);

  // Every charge up to the end of this month, so the current month includes charges still ahead.
  // The React Compiler memoizes these, so they rerun only when their inputs change.
  const charges = inputs
    ? buildLedger(inputs, today, new Date(today.getFullYear(), today.getMonth() + 1, 1))
    : [];
  const missing = missingRateDates(
    charges.map((c) => c.date),
    todayKey,
    new Set(history.map((h) => h.date)),
  );
  const loadingRates = usePastRateSync(missing);
  const convert = makeConverter(history, rates, currency, todayKey);
  const summary = spendingSummary(
    charges,
    convert,
    today,
    mode,
    (c) => c.category || strings.analytics.noCategory,
  );

  if (inputs === null) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  const stored = inputs.map((input) => input.subscription);
  const subscriptions = inCurrency(stored, rates, currency);
  const monthly = monthlyTotalMinor(subscriptions);
  if (monthly === 0 && summary.last12Minor === 0) {
    return <EmptyState title={strings.analytics.title} message={strings.analytics.emptyMessage} />;
  }

  const money = (minor: number) => formatMoney(minor, currency);
  const palette = SeriesColors[scheme];
  // Colours follow the biggest categories of the whole year, so switching mode doesn't repaint.
  const groups: ChartGroup[] = topGroups(summary.months, palette.series.length).map((key, i) => ({
    key,
    label: key,
    color: palette.series[i],
  }));
  const rest: ChartGroup = {
    key: REST,
    label: strings.analytics.everythingElse,
    color: palette.rest,
  };
  const listed = new Set(groups.map((g) => g.key));
  const hasRest = summary.months.some((m) =>
    Object.keys(m.groups).some((k) => !listed.has(k) && m.groups[k] > 0),
  );
  const legend = hasRest ? [...groups, rest] : groups;

  const month = summary.months[selected] ?? summary.months[summary.months.length - 1];
  const monthLabel = month.month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const monthParts = Object.entries(month.groups)
    .filter(([, amount]) => amount > 0)
    .sort((a, b) => b[1] - a[1]);
  const colorOf = (key: string) => groups.find((g) => g.key === key)?.color ?? palette.rest;

  const change =
    summary.previous12Minor === null
      ? null
      : Math.round(
          ((summary.last12Minor - summary.previous12Minor) / summary.previous12Minor) * 100,
        );

  const categories = totalsByCategory(subscriptions);
  const months = upcomingByMonth(subscriptions, today);
  const maxMonth = Math.max(...months.map((m) => m.totalMinor), 1);
  const top = mostExpensive(subscriptions);
  const topMax = top.length > 0 ? monthlyCostMinor(top[0]) : 1;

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

          <Section title={strings.analytics.perMonthChart}>
            <SpendingChart
              months={summary.months}
              groups={groups}
              rest={rest}
              selected={selected}
              onSelect={setSelected}
            />
            <ChartLegend groups={legend} />
            <View style={styles.monthDetails}>
              <ThemedText type="smallBold">
                {strings.analytics.monthTotal(monthLabel, money(month.totalMinor))}
              </ThemedText>
              {monthParts.length === 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  {strings.analytics.nothingThisMonth}
                </ThemedText>
              )}
              {monthParts.map(([key, amount]) => (
                <View key={key} style={styles.partRow}>
                  <View style={[styles.swatch, { backgroundColor: colorOf(key) }]} />
                  <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                    {key}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {money(amount)}
                  </ThemedText>
                </View>
              ))}
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {loadingRates ? strings.analytics.loadingRates : strings.analytics.perMonthChartHint}
            </ThemedText>
          </Section>

          <Section title={strings.analytics.byCategory}>
            {categories.map((c) => (
              <Bar
                key={c.category}
                label={c.category}
                value={money(c.monthlyMinor)}
                fraction={monthly > 0 ? c.monthlyMinor / monthly : 0}
              />
            ))}
          </Section>

          <Section title={strings.analytics.nextMonths}>
            {months.map((m) => (
              <Bar
                key={m.month.toISOString()}
                label={m.month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                value={money(m.totalMinor)}
                fraction={m.totalMinor / maxMonth}
              />
            ))}
          </Section>

          <Section title={strings.analytics.mostExpensive}>
            {top.map((sub) => {
              const cost = monthlyCostMinor(sub);
              return (
                <Bar
                  key={sub.id}
                  label={sub.name}
                  value={strings.analytics.monthlyEquivalent(money(Math.round(cost)))}
                  fraction={cost / topMax}
                />
              );
            })}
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
