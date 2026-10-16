import type { ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BASE_CURRENCY } from '@/constants/currency';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { useRates, useSubscriptions } from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { inBaseCurrency } from '@/lib/currency';
import { mostExpensive, totalsByCategory, upcomingByMonth } from '@/lib/analytics';
import { formatMoney, monthlyCostMinor, monthlyTotalMinor } from '@/lib/subscription';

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

export default function AnalyticsScreen() {
  const stored = useSubscriptions();
  const rates = useRates();
  const today = new Date();

  if (stored === null) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  // Everything below is in the base currency.
  const subscriptions = inBaseCurrency(stored, rates);
  const monthly = monthlyTotalMinor(subscriptions);
  if (monthly === 0) {
    return <EmptyState title={strings.analytics.title} message={strings.analytics.emptyMessage} />;
  }

  const money = (minor: number) => formatMoney(minor, BASE_CURRENCY);
  const categories = totalsByCategory(subscriptions);
  const months = upcomingByMonth(subscriptions, today);
  const maxMonth = Math.max(...months.map((m) => m.totalMinor), 1);
  const top = mostExpensive(subscriptions);
  const topMax = top.length > 0 ? monthlyCostMinor(top[0]) : 1;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.content}>
          <ThemedText type="subtitle">{strings.analytics.title}</ThemedText>

          <View style={styles.total}>
            <ThemedText type="subtitle">{money(monthly)}</ThemedText>
            <ThemedText themeColor="textSecondary">
              {strings.analytics.perMonth} · {strings.analytics.perYear(money(monthly * 12))}
            </ThemedText>
          </View>

          <Section title={strings.analytics.byCategory}>
            {categories.map((c) => (
              <Bar
                key={c.category}
                label={c.category}
                value={money(c.monthlyMinor)}
                fraction={c.monthlyMinor / monthly}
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
  fill: {
    height: '100%',
    borderRadius: 4,
  },
});
