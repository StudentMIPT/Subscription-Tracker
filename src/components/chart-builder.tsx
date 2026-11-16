import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import { AnalyticsFilter } from '@/components/analytics-filter';
import {
  axisLabel,
  ChartBody,
  chartTitle,
  PeriodPicker,
  stackLabel,
  withX,
  type ChartContext,
} from '@/components/analytics-chart';
import { ChoiceChips } from '@/components/choice-chips';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { GROUP_BY_OPTIONS, type ChargeFilter, type GroupBy } from '@/lib/analytics';
import {
  DEFAULT_PLANNED_MONTHS,
  isTimeAxis,
  MAX_PLANNED_MONTHS,
  stackOptions,
  TIME_AXES,
  type ChartDef,
  type TimeAxis,
} from '@/lib/charts';

const MODES: ChartDef['mode'][] = ['screen', 'paid', 'spread'];

function Question({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.question}>
      <ThemedText type="smallBold">{title}</ThemedText>
      {hint && (
        <ThemedText type="small" themeColor="textSecondary">
          {hint}
        </ThemedText>
      )}
      {children}
    </View>
  );
}

function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.switchRow}>
      <ThemedText type="small" style={styles.flex}>
        {label}
      </ThemedText>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

/** "Months ahead   ‹  6  ›": a whole number stepped within `min` and `max`. */
function CountStepper({
  label,
  value,
  min,
  max,
  fewer,
  more,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  fewer: string;
  more: string;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  const arrow = (by: number, disabled: boolean, text: string, a11y: string) => (
    <Pressable
      onPress={() => onChange(value + by)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={Spacing.two}
      style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}>
      <ThemedText style={{ color: disabled ? theme.textSecondary : theme.tint }}>{text}</ThemedText>
    </Pressable>
  );
  return (
    <View style={styles.switchRow} accessibilityLabel={`${label}: ${value}`}>
      <ThemedText type="small" style={styles.flex}>
        {label}
      </ThemedText>
      {arrow(-1, value <= min, '‹', fewer)}
      <ThemedText style={styles.count}>{value}</ThemedText>
      {arrow(1, value >= max, '›', more)}
    </View>
  );
}

/**
 * The guided chart builder: a few plain questions (what each bar is, what the colours show,
 * which period, how charges count, which charges) with a live preview on top, instead of free X
 * and Y axes. Nothing is saved until you tap Save.
 */
export function ChartBuilder({
  initial,
  isNew,
  context,
  choices,
  onSave,
  onClose,
}: {
  initial: ChartDef;
  isNew: boolean;
  context: ChartContext;
  /** Every value the filter can pick, per kind. */
  choices: Record<GroupBy, { key: string; label: string }[]>;
  onSave: (def: ChartDef) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState(initial);
  const text = strings.analytics.charts.builder;
  const time = isTimeAxis(draft.x);
  const autoTitle = chartTitle({ ...draft, title: '' });
  const setQuick = (patch: Partial<ChartDef['quick']>) =>
    setDraft((d) => ({ ...d, quick: { ...d.quick, ...patch } }));

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ThemedView style={styles.sheet}>
        <View style={styles.header}>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText style={{ color: theme.tint }}>{text.cancel}</ThemedText>
          </Pressable>
          <ThemedText type="smallBold">{isNew ? text.newTitle : text.editTitle}</ThemedText>
          <Pressable onPress={() => onSave(draft)} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText type="smallBold" style={{ color: theme.tint }}>
              {isNew ? text.add : text.save}
            </ThemedText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.preview, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              {draft.title.trim() || autoTitle}
            </ThemedText>
            <ChartBody def={draft} context={context} onChange={setDraft} />
          </View>

          <Question title={text.name}>
            <TextInput
              value={draft.title}
              onChangeText={(title) => setDraft((d) => ({ ...d, title }))}
              placeholder={autoTitle}
              placeholderTextColor={theme.textSecondary}
              accessibilityLabel={text.name}
              returnKeyType="done"
              style={[
                styles.input,
                { color: theme.text, backgroundColor: theme.backgroundElement },
              ]}
            />
          </Question>

          <Question title={text.x} hint={text.xHint}>
            <ThemedText type="small" themeColor="textSecondary">
              {text.xTime}
            </ThemedText>
            <ChoiceChips
              options={TIME_AXES}
              value={draft.x as TimeAxis}
              onChange={(x) => setDraft((d) => withX(d, x))}
              label={axisLabel}
            />
            <ThemedText type="small" themeColor="textSecondary">
              {text.xGroup}
            </ThemedText>
            <ChoiceChips
              options={GROUP_BY_OPTIONS}
              value={draft.x as GroupBy}
              onChange={(x) => setDraft((d) => withX(d, x))}
              label={axisLabel}
            />
          </Question>

          <Question title={text.stack} hint={text.stackHint}>
            <ChoiceChips
              options={stackOptions(draft.x)}
              value={draft.stack}
              onChange={(stack) => setDraft((d) => ({ ...d, stack }))}
              label={stackLabel}
            />
          </Question>

          <Question title={text.period}>
            <PeriodPicker def={draft} context={context} onChange={setDraft} />
            <SwitchRow
              label={text.planned}
              value={draft.planned > 0}
              onChange={(on) =>
                setDraft((d) => ({
                  ...d,
                  planned: on ? initial.planned || DEFAULT_PLANNED_MONTHS : 0,
                }))
              }
            />
            {draft.planned > 0 && (
              <CountStepper
                label={text.plannedMonths}
                value={draft.planned}
                min={1}
                max={MAX_PLANNED_MONTHS}
                fewer={text.plannedFewer}
                more={text.plannedMore}
                onChange={(planned) => setDraft((d) => ({ ...d, planned }))}
              />
            )}
          </Question>

          <Question title={text.mode}>
            <ChoiceChips
              options={MODES}
              value={draft.mode}
              onChange={(mode) => setDraft((d) => ({ ...d, mode }))}
              label={(m) => text.modes[m]}
            />
          </Question>

          <Question title={text.filter} hint={text.filterHint}>
            <AnalyticsFilter
              filter={draft.filter}
              choices={choices}
              onChange={(filter: ChargeFilter) => setDraft((d) => ({ ...d, filter }))}
              hint={text.filterSheetHint}
            />
          </Question>

          <Question title={text.quick} hint={text.quickHint}>
            <SwitchRow
              label={text.quickPeriod}
              value={draft.quick.period === true}
              onChange={(on) => setQuick({ period: on || undefined })}
            />
            {!time && (
              <SwitchRow
                label={text.quickX}
                value={draft.quick.x !== undefined}
                onChange={(on) =>
                  setQuick({ x: on ? (initial.quick.x ?? [...GROUP_BY_OPTIONS]) : undefined })
                }
              />
            )}
            <SwitchRow
              label={text.quickStack}
              value={draft.quick.stack === true}
              onChange={(on) => setQuick({ stack: on || undefined })}
            />
          </Question>
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    paddingTop: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.three,
    paddingBottom: Spacing.six,
  },
  preview: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  question: {
    gap: Spacing.two,
  },
  input: {
    fontSize: 16,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  stepButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    minWidth: 28,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
