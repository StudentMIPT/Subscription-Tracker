import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { describeEvent, describePlan, formatDay, type HistoryEntry } from '@/lib/history';
import { formatMoney, type PastPlan, type Spending } from '@/lib/subscription';

function Card({ title, children }: { title: string; children: React.ReactNode }) {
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

export function TotalSpent({
  spending,
  since,
  hint = strings.form.spentHint,
}: {
  spending: Spending[];
  since: string;
  hint?: string;
}) {
  const charges = spending.reduce((sum, s) => sum + s.charges, 0);
  const amount =
    spending.length === 0
      ? formatMoney(0, 'USD')
      : spending.map((s) => formatMoney(s.amountMinor, s.currency)).join(' + ');
  return (
    <Card title={strings.form.spentTitle}>
      <ThemedText>{strings.form.spent(amount, charges, formatDay(since))}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {hint}
      </ThemedText>
    </Card>
  );
}

/** Earlier plans, newest first, each with the dates it applied. */
export function PlanHistory({ pastPlans }: { pastPlans: PastPlan[] }) {
  if (pastPlans.length === 0) return null;
  return (
    <Card title={strings.history.pastPlans}>
      {pastPlans.map((plan, index) => (
        <ThemedText key={index} type="small">
          {strings.history.pastPlan(
            describePlan(plan),
            plan.startsOn ? formatDay(plan.startsOn) : strings.history.since,
            formatDay(plan.endsOn),
          )}
        </ThemedText>
      ))}
    </Card>
  );
}

/** The change log, newest first. */
export function HistoryList({ entries }: { entries: HistoryEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <Card title={strings.history.title}>
      {entries.map((entry) => {
        const { title, lines } = describeEvent(entry.event);
        return (
          <View key={entry.id} style={styles.entry}>
            <View style={styles.entryHeader}>
              <ThemedText type="smallBold">{title}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatDay(entry.at.slice(0, 10))}
              </ThemedText>
            </View>
            {lines.map((line, index) => (
              <ThemedText key={index} type="small" themeColor="textSecondary">
                {line}
              </ThemedText>
            ))}
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  entry: {
    gap: Spacing.half,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
});
