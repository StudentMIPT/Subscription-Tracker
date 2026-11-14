import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { MonthSpending } from '@/lib/analytics';

export type ChartGroup = { key: string; label: string; color: string };

type SpendingChartProps = {
  months: MonthSpending[];
  /** Stacked bottom to top in this order. Amounts of groups not listed go to `rest`. */
  groups: ChartGroup[];
  rest: ChartGroup;
  selected: number;
  onSelect: (index: number) => void;
};

const Y_LABEL_WIDTH = 40;
const HEIGHT = 160;
/** A thin gap between stacked segments, so neighbouring colours stay apart. */
const STACK_GAP = 2;

/** "1.2k" style axis labels, in major units. */
function compact(minor: number): string {
  const major = minor / 100;
  if (major >= 10_000) return `${Math.round(major / 1000)}k`;
  if (major >= 1000) return `${(major / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(major));
}

const SECTIONS = 4;

/** A round step between axis lines, so the labels are even numbers; the axis top is 4 steps. */
function niceStep(max: number): number {
  const raw = Math.max(max, 100) / SECTIONS;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  for (const factor of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    if (factor * magnitude >= raw) return factor * magnitude;
  }
  return 10 * magnitude;
}

/** Monthly spending as stacked bars, one per month; tapping a bar selects its month. */
export function SpendingChart({ months, groups, rest, selected, onSelect }: SpendingChartProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const listed = new Set(groups.map((g) => g.key));

  const slot = width > 0 ? (width - Y_LABEL_WIDTH - Spacing.two) / months.length : 0;
  const barWidth = Math.max(6, Math.floor(slot * 0.6));
  const spacing = Math.max(2, slot - barWidth);
  const maxValue = niceStep(Math.max(...months.map((m) => m.totalMinor))) * SECTIONS;

  const stackData = months.map((month, index) => {
    const restAmount = Object.entries(month.groups)
      .filter(([key]) => !listed.has(key))
      .reduce((sum, [, amount]) => sum + amount, 0);
    const parts = [
      ...groups.map((g) => ({ value: month.groups[g.key] ?? 0, color: g.color })),
      { value: restAmount, color: rest.color },
    ].filter((part) => part.value > 0);
    const isSelected = index === selected;
    return {
      label: month.month.toLocaleDateString('en-US', { month: 'narrow' }),
      labelTextStyle: {
        color: isSelected ? theme.text : theme.textSecondary,
        fontWeight: isSelected ? ('700' as const) : ('400' as const),
        fontSize: 11,
      },
      onPress: () => onSelect(index),
      stacks:
        parts.length > 0
          ? parts.map((part, i) => ({
              ...part,
              marginBottom: i === 0 ? 0 : STACK_GAP,
              // Dim the other months while one is selected.
              ...(selected >= 0 && !isSelected ? { color: `${String(part.color)}66` } : {}),
            }))
          : [{ value: 0, color: 'transparent' }],
    };
  });

  return (
    <View
      style={styles.container}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="adjustable"
      accessibilityLabel="Spending per month">
      {width > 0 && (
        <BarChart
          stackData={stackData}
          height={HEIGHT}
          width={width - Y_LABEL_WIDTH}
          barWidth={barWidth}
          spacing={spacing}
          initialSpacing={spacing / 2}
          endSpacing={0}
          maxValue={maxValue}
          noOfSections={SECTIONS}
          stackBorderTopLeftRadius={4}
          stackBorderTopRightRadius={4}
          yAxisLabelWidth={Y_LABEL_WIDTH}
          formatYLabel={(label) => compact(Number(label))}
          yAxisTextStyle={[styles.axisText, { color: theme.textSecondary }]}
          yAxisThickness={0}
          xAxisThickness={1}
          xAxisColor={theme.separator}
          rulesColor={theme.separator}
          rulesType="solid"
          disableScroll
          disablePress={false}
        />
      )}
      {width === 0 && <View style={{ height: HEIGHT + 24 }} />}
    </View>
  );
}

/** The colour key under the chart; groups in the same order and colours as the bars. */
export function ChartLegend({ groups }: { groups: ChartGroup[] }) {
  return (
    <View style={styles.legend}>
      {groups.map((group) => (
        <View key={group.key} style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: group.color }]} />
          <ThemedText type="small" themeColor="textSecondary">
            {group.label}
          </ThemedText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  axisText: {
    fontSize: 11,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
    rowGap: Spacing.one,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
