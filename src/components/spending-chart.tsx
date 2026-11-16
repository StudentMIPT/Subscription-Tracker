import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { MonthSpending } from '@/lib/analytics';
import type { TimeAxis } from '@/lib/charts';
import { localizeNumber } from '@/lib/locale';

export type ChartGroup = { key: string; label: string; color: string };

type SpendingChartProps = {
  /** One bar each; `month` is the first month of the bar's step of time. */
  months: MonthSpending[];
  /** What one bar covers. Default: a month. */
  axis?: TimeAxis;
  /** Index of the first planned month; it and the months after it are drawn faded. */
  firstAhead: number;
  /** Stacked bottom to top in this order. Amounts of groups not listed go to `rest`. */
  groups: ChartGroup[];
  rest: ChartGroup;
  selected: number;
  onSelect: (index: number) => void;
};

const Y_LABEL_WIDTH = 40;
/** Wide enough for "Jan '27" at the axis font size; labels may overhang their bar's slot. */
const X_LABEL_WIDTH = 44;
/** Planned months are drawn at this opacity (hex alpha), so they read as not paid yet. */
const AHEAD_ALPHA = '59';
const HEIGHT = 160;
/** A thin gap between stacked segments, so neighbouring colours stay apart. */
const STACK_GAP = 2;

/** "1.2k" style axis labels, in major units. */
function compact(minor: number): string {
  const major = minor / 100;
  if (major >= 10_000) return `${Math.round(major / 1000)}k`;
  if (major >= 1000) return localizeNumber(`${(major / 1000).toFixed(1).replace(/\.0$/, '')}k`);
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

/**
 * Which months get an X-axis label: the first month of each quarter, plus the selected month.
 * Quarter labels too close to the selected one are left out so the labels never overlap.
 */
export function labelledMonths(months: Date[], selected: number): Set<number> {
  const labelled = new Set<number>();
  months.forEach((month, index) => {
    if (month.getMonth() % 3 === 0 && Math.abs(index - selected) > 2) labelled.add(index);
  });
  if (selected >= 0 && selected < months.length) labelled.add(selected);
  return labelled;
}

/**
 * Which bars of quarters or years get a label: all of them when they fit, otherwise every other
 * one counted back from the selected bar, so the selected one is always named.
 */
export function labelledSteps(count: number, selected: number): Set<number> {
  const every = count <= 8 ? 1 : Math.ceil(count / 6);
  const anchor = selected >= 0 && selected < count ? selected : count - 1;
  const labelled = new Set<number>();
  for (let i = 0; i < count; i++) if ((anchor - i) % every === 0) labelled.add(i);
  return labelled;
}

/** "Q1 '26" for a quarter, "2026" for a year. */
export function stepAxisLabel(start: Date, axis: TimeAxis): string {
  if (axis === 'year') return String(start.getFullYear());
  if (axis === 'quarter')
    return `Q${Math.floor(start.getMonth() / 3) + 1} '${String(start.getFullYear()).slice(2)}`;
  return monthAxisLabel(start);
}

/** "Apr", or "Jan '27" for January so the year is always on the axis. */
export function monthAxisLabel(month: Date): string {
  const name = month.toLocaleDateString('en-US', { month: 'short' });
  return month.getMonth() === 0 ? `${name} '${String(month.getFullYear()).slice(2)}` : name;
}

/**
 * Monthly spending as stacked bars, one per month; tapping a bar selects its month. Planned months
 * are faded and the selected month sits on a highlighted band.
 */
export function SpendingChart({
  months,
  axis = 'month',
  firstAhead,
  groups,
  rest,
  selected,
  onSelect,
}: SpendingChartProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const listed = new Set(groups.map((g) => g.key));

  const slot = width > 0 ? (width - Y_LABEL_WIDTH - Spacing.two) / months.length : 0;
  const barWidth = Math.max(6, Math.min(40, Math.floor(slot * 0.6)));
  const spacing = Math.max(2, slot - barWidth);
  const maxValue = niceStep(Math.max(...months.map((m) => m.totalMinor))) * SECTIONS;

  const labelled =
    axis === 'month'
      ? labelledMonths(
          months.map((m) => m.month),
          selected,
        )
      : labelledSteps(months.length, selected);

  const stackData = months.map((month, index) => {
    const restAmount = Object.entries(month.groups)
      .filter(([key]) => !listed.has(key))
      .reduce((sum, [, amount]) => sum + amount, 0);
    const parts = [
      ...groups.map((g) => ({ value: month.groups[g.key] ?? 0, color: g.color })),
      { value: restAmount, color: rest.color },
    ].filter((part) => part.value > 0);
    const isSelected = index === selected;
    const ahead = index >= firstAhead;
    const label = labelled.has(index) ? stepAxisLabel(month.month, axis) : '';
    return {
      label,
      // A wider box than the bar's slot, centred under the bar, so "Jan '27" fits.
      labelComponent: () => (
        <View
          style={[
            styles.xLabel,
            // The last label ends at the chart's edge rather than spilling past it.
            {
              marginLeft:
                index === months.length - 1 ? slot - X_LABEL_WIDTH : (slot - X_LABEL_WIDTH) / 2,
            },
          ]}>
          <Text
            numberOfLines={1}
            style={[
              styles.axisText,
              {
                color: isSelected ? theme.text : theme.textSecondary,
                fontWeight: isSelected ? '700' : '400',
              },
            ]}>
            {label}
          </Text>
        </View>
      ),
      onPress: () => onSelect(index),
      stacks:
        parts.length > 0
          ? parts.map((part, i) => ({
              ...part,
              marginBottom: i === 0 ? 0 : STACK_GAP,
              ...(ahead ? { color: `${part.color}${AHEAD_ALPHA}` } : {}),
            }))
          : [{ value: 0, color: 'transparent' }],
    };
  });

  // Gifted Charts puts bar i at initialSpacing + i * (barWidth + spacing) after the Y labels.
  const bandLeft = Y_LABEL_WIDTH + spacing / 2 + selected * (barWidth + spacing) - spacing / 2;

  return (
    <View
      style={styles.container}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityRole="adjustable"
      accessibilityLabel={`Spending per ${axis}`}>
      {width > 0 && selected >= 0 && (
        <View
          pointerEvents="none"
          style={[
            styles.band,
            {
              left: bandLeft,
              width: barWidth + spacing,
              height: HEIGHT + 4,
              backgroundColor: theme.backgroundSelected,
            },
          ]}
        />
      )}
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

/**
 * The colour key under the chart; groups in the same order and colours as the bars. Tapping an
 * item switches it off or on again.
 */
export function ChartLegend({
  groups,
  hidden,
  onToggle,
  chooseLabel,
  onChoose,
}: {
  groups: ChartGroup[];
  hidden: ReadonlySet<string>;
  onToggle: (key: string) => void;
  /** A last chip that opens the choice of which groups get their own colour. */
  chooseLabel?: string;
  onChoose?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.legend}>
      {groups.map((group) => {
        const off = hidden.has(group.key);
        return (
          <Pressable
            key={group.key}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !off }}
            accessibilityLabel={group.label}
            hitSlop={6}
            onPress={() => onToggle(group.key)}
            style={({ pressed }) => [
              styles.legendItem,
              { backgroundColor: off ? 'transparent' : theme.backgroundSelected },
              pressed && styles.pressed,
            ]}>
            <View
              style={[
                styles.swatch,
                off
                  ? { borderWidth: 1.5, borderColor: theme.textSecondary }
                  : { backgroundColor: group.color },
              ]}
            />
            <ThemedText
              type="small"
              themeColor={off ? 'textSecondary' : 'text'}
              style={off && styles.struck}
              numberOfLines={1}>
              {group.label}
            </ThemedText>
          </Pressable>
        );
      })}
      {onChoose && chooseLabel && (
        <Pressable
          accessibilityRole="button"
          hitSlop={6}
          onPress={onChoose}
          style={({ pressed }) => [
            styles.legendItem,
            { borderWidth: 1, borderColor: theme.tint },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="small" style={{ color: theme.tint }}>
            {chooseLabel}
          </ThemedText>
        </Pressable>
      )}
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
  xLabel: {
    width: X_LABEL_WIDTH,
    alignItems: 'center',
  },
  band: {
    position: 'absolute',
    top: 8,
    borderRadius: 6,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    maxWidth: '100%',
    paddingVertical: Spacing.half,
    paddingHorizontal: Spacing.two,
    borderRadius: 999,
  },
  pressed: {
    opacity: 0.6,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
