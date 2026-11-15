import { useRef, useState, type ReactNode } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ChartGroupsSheet } from '@/components/chart-groups-sheet';
import { ChoiceChips } from '@/components/choice-chips';
import { SelectField } from '@/components/select-field';
import { ChartLegend, SpendingChart, type ChartGroup } from '@/components/spending-chart';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import {
  chargeGroup,
  chartGroupKeys,
  FILTER_KINDS,
  groupTotals,
  isFilterOn,
  matchesFilter,
  monthKey,
  TOTALS_PERIODS,
  withoutGroups,
  type AmountMode,
  type GroupBy,
  type GroupFallbacks,
} from '@/lib/analytics';
import {
  chartBuckets,
  chartRange,
  currentBucket,
  isTimeAxis,
  stackOptions,
  type ChartDef,
  type StackBy,
  type TimeAxis,
} from '@/lib/charts';
import type { Charge } from '@/lib/ledger';
import type { Converter } from '@/lib/rate-history';

/** What every chart on the screen draws from. */
export type ChartContext = {
  /** Charges the screen's Filter lets through, up to the end of the planned months. */
  charges: Charge[];
  convert: Converter;
  today: Date;
  /** The When paid / Spread switch at the top of the screen. */
  screenMode: AmountMode;
  fallbacks: GroupFallbacks;
  countryOf: (paymentMethod: string) => string;
  money: (minor: number) => string;
  palette: { series: readonly string[]; rest: string };
  /** The earliest and latest month a custom period can reach. */
  firstMonth: Date;
  lastMonth: Date;
};

const REST = '__rest__';
/** Rows in a chart of groups before "Show all". */
const ROWS = 8;

const shortMonth = (date: Date) =>
  date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

/** The chart's name: your own, or one made from what it shows. */
export function chartTitle(def: ChartDef): string {
  if (def.title.trim()) return def.title.trim();
  if (def.builtIn === 'totals') return strings.analytics.charts.totalsTitle;
  if (isTimeAxis(def.x)) return strings.analytics.charts.spentPer[def.x];
  return strings.analytics.charts.spendingBy(strings.analytics.groupBy[def.x]);
}

export function axisLabel(axis: ChartDef['x']): string {
  return isTimeAxis(axis) ? strings.analytics.charts.axes[axis] : strings.analytics.groupBy[axis];
}

export function stackLabel(stack: StackBy): string {
  return stack === 'none' ? strings.analytics.charts.stackNone : strings.analytics.groupBy[stack];
}

/** Changes what the bars are, keeping the colours valid (they can't show the same thing). */
export function withX(def: ChartDef, x: ChartDef['x']): ChartDef {
  return { ...def, x, stack: def.stack === x ? 'none' : def.stack };
}

function stepName(start: Date, axis: TimeAxis): string {
  if (axis === 'year') return String(start.getFullYear());
  if (axis === 'quarter') return `Q${Math.floor(start.getMonth() / 3) + 1} ${start.getFullYear()}`;
  return start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function Bar({
  label,
  value,
  fraction,
  segments,
}: {
  label: string;
  value: string;
  /** Length of the whole bar against the longest one. */
  fraction: number;
  /** Coloured parts, as shares of this bar; one tinted fill when left out. */
  segments?: { key: string; share: number; color: string }[];
}) {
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
        <View style={[styles.fill, { width: `${Math.max(fraction, 0.01) * 100}%` }]}>
          {segments ? (
            segments.map((s) => (
              <View
                key={s.key}
                style={{ flexGrow: s.share, flexBasis: 0, backgroundColor: s.color }}
              />
            ))
          ) : (
            <View style={[styles.flex, { backgroundColor: theme.tint }]} />
          )}
        </View>
      </View>
    </View>
  );
}

/** "‹  Mar 2025  ›": a month you step back and forth, within `min` and `max`. */
export function MonthStepper({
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
      <ThemedText style={styles.stepValue}>{shortMonth(value)}</ThemedText>
      {arrow(1, value >= max, '›', strings.analytics.totals.later(label))}
    </View>
  );
}

/** Period chips, with From and To steppers under them for a custom period. */
export function PeriodPicker({
  def,
  context,
  onChange,
}: {
  def: ChartDef;
  context: ChartContext;
  onChange: (def: ChartDef) => void;
}) {
  const range = chartRange({ ...def, planned: false }, context.today, context.charges);
  const from = range.from;
  const to = new Date(from.getFullYear(), from.getMonth() + range.months - 1, 1);
  const setCustom = (a: Date, b: Date) => onChange({ ...def, from: monthKey(a), to: monthKey(b) });
  return (
    <>
      <ChoiceChips
        options={TOTALS_PERIODS}
        value={def.period}
        onChange={(period) => onChange({ ...def, period })}
        label={(p) => strings.analytics.totals.periods[p]}
      />
      {def.period === 'custom' && (
        <View style={styles.steppers}>
          <MonthStepper
            label={strings.analytics.totals.from}
            value={from}
            min={context.firstMonth}
            max={to}
            onChange={(month) => setCustom(month, to)}
          />
          <MonthStepper
            label={strings.analytics.totals.to}
            value={to}
            min={from}
            max={context.lastMonth}
            onChange={(month) => setCustom(from, month)}
          />
        </View>
      )}
    </>
  );
}

/**
 * The chart itself: bars over time, or one row per group, with its legend and what the selected
 * bar was spent on. Taps on the legend and the colour choices are saved straight to `def`.
 */
export function ChartBody({
  def,
  context,
  onChange,
}: {
  def: ChartDef;
  context: ChartContext;
  onChange: (def: ChartDef) => void;
}) {
  const theme = useTheme();
  const [selected, setSelected] = useState<number | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [allRows, setAllRows] = useState(false);
  const { convert, today, fallbacks, countryOf, money, palette } = context;

  const mode = def.mode === 'screen' ? context.screenMode : def.mode;
  const charges = isFilterOn(def.filter)
    ? context.charges.filter((c) => matchesFilter(c, def.filter, fallbacks, countryOf))
    : context.charges;
  const range = chartRange(def, today, charges);
  const stack = def.stack;
  const stacked = stack !== 'none';
  const time = isTimeAxis(def.x);

  const labels = new Map<string, string>();
  const xLabels = new Map<string, string>();
  const x = def.x;
  const buckets = chartBuckets(charges, convert, {
    x,
    from: range.from,
    months: range.months,
    mode,
    today,
    xOf: isTimeAxis(x)
      ? () => ''
      : (c) => {
          const group = chargeGroup(c, x, fallbacks, countryOf);
          xLabels.set(group.key, group.label);
          return group.key;
        },
    stackOf: !stacked
      ? () => ''
      : (c) => {
          const group = chargeGroup(c, stack, fallbacks, countryOf);
          labels.set(group.key, group.label);
          return group.key;
        },
  });

  // Colours, hiding and "Choose…" work on the stack groups, the same way on every chart.
  const stackKind: GroupBy = stacked ? stack : 'category';
  const hidden = new Set(stacked ? (def.hidden[stackKind] ?? []) : []);
  const excluded = new Set(stacked ? (def.excluded[stackKind] ?? []) : []);
  const picked = def.picked[stackKind];
  const included = withoutGroups(buckets, (key) => excluded.has(key));
  const groups: ChartGroup[] = stacked
    ? chartGroupKeys(included, picked, palette.series.length).map((key, i) => ({
        key,
        label: labels.get(key) ?? key,
        color: palette.series[i],
      }))
    : [{ key: '', label: '', color: time ? palette.series[0] : theme.tint }];
  const rest: ChartGroup = {
    key: REST,
    label: strings.analytics.everythingElse,
    color: palette.rest,
  };
  const listed = new Set(groups.map((g) => g.key));
  const hasRest =
    stacked &&
    included.some((b) => Object.keys(b.groups).some((k) => !listed.has(k) && b.groups[k] > 0));
  const legend = hasRest ? [...groups, rest] : groups;
  const isHidden = (key: string) => hidden.has(listed.has(key) ? key : REST);
  const shown = withoutGroups(included, isHidden);
  const colorOf = (key: string) => groups.find((g) => g.key === key)?.color ?? palette.rest;

  const toggleGroup = (key: string) => {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange({ ...def, hidden: { ...def.hidden, [stackKind]: [...next] } });
  };
  const setExcluded = (key: string, out: boolean) => {
    const next = new Set(excluded);
    if (out) next.add(key);
    else next.delete(key);
    onChange({ ...def, excluded: { ...def.excluded, [stackKind]: [...next] } });
  };
  const setPicked = (keys: string[] | undefined) => {
    const next = { ...def.picked };
    if (keys === undefined) delete next[stackKind];
    else next[stackKind] = keys;
    onChange({ ...def, picked: next });
  };

  const legendBlock = stacked && (
    <>
      <ChartLegend
        groups={legend}
        hidden={hidden}
        onToggle={toggleGroup}
        chooseLabel={strings.analytics.choose.button[stackKind]}
        onChoose={() => setChoosing(true)}
      />
      <ChartGroupsSheet
        visible={choosing}
        title={strings.analytics.choose.title[stackKind]}
        groups={groupTotals(buckets).map((g) => ({ ...g, label: labels.get(g.key) ?? g.key }))}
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
    </>
  );

  if (isTimeAxis(x)) {
    const index = Math.min(selected ?? currentBucket(buckets, today), buckets.length - 1);
    const bar = shown[index];
    const firstAhead = buckets.findIndex((b) => b.ahead);
    const name = bar?.start ? stepName(bar.start, x) : '';
    const parts = bar
      ? Object.entries(bar.groups)
          .filter(([, amount]) => amount > 0)
          .sort((a, b) => b[1] - a[1])
      : [];
    const hiddenInBar = bar ? buckets[index].totalMinor - bar.totalMinor : 0;
    return (
      <>
        <SpendingChart
          months={shown.map((b) => ({
            month: b.start ?? range.from,
            totalMinor: b.totalMinor,
            groups: b.groups,
          }))}
          axis={x}
          firstAhead={firstAhead === -1 ? shown.length : firstAhead}
          groups={groups}
          rest={rest}
          selected={index}
          onSelect={setSelected}
        />
        {legendBlock}
        {buckets.length === 1 && (
          <ThemedText type="small" themeColor="textSecondary">
            {strings.analytics.charts.oneBar}
          </ThemedText>
        )}
        {bar && (
          <View style={styles.details}>
            <ThemedText type="smallBold">
              {strings.analytics.monthTotal(
                bar.ahead ? strings.analytics.planned(name) : name,
                money(bar.totalMinor),
              )}
            </ThemedText>
            {hiddenInBar > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {strings.analytics.hiddenAmount(money(hiddenInBar))}
              </ThemedText>
            )}
            {parts.length === 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                {bar.ahead ? strings.analytics.nothingPlanned : strings.analytics.nothingThisMonth}
              </ThemedText>
            )}
            {stacked &&
              parts.map(([key, amount]) => (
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
        )}
      </>
    );
  }

  // One row per group, biggest first, after what you hid.
  const rows = shown
    .filter((b) => b.totalMinor > 0)
    .sort((a, b) => b.totalMinor - a.totalMinor || a.key.localeCompare(b.key));
  const sum = rows.reduce((total, row) => total + row.totalMinor, 0);
  const hiddenSum = buckets.reduce((total, b) => total + b.totalMinor, 0) - sum;
  const visible = allRows ? rows : rows.slice(0, ROWS);
  const from = range.from;
  const to = new Date(from.getFullYear(), from.getMonth() + range.months - 1, 1);
  const current = new Date(today.getFullYear(), today.getMonth(), 1);
  const order = [...groups.map((g) => g.key), REST];
  return (
    <>
      <ThemedText type="smallBold">
        {to.getTime() === current.getTime()
          ? strings.analytics.totals.sum(money(sum), shortMonth(from))
          : strings.analytics.totals.sumBetween(money(sum), shortMonth(from), shortMonth(to))}
      </ThemedText>
      {hiddenSum > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {strings.analytics.hiddenAmount(money(hiddenSum))}
        </ThemedText>
      )}
      {rows.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {strings.analytics.totals.empty}
        </ThemedText>
      )}
      {visible.map((row) => {
        const segments = stacked
          ? order
              .map((key) => {
                const amount =
                  key === REST
                    ? Object.entries(row.groups)
                        .filter(([k]) => !listed.has(k))
                        .reduce((total, [, a]) => total + a, 0)
                    : (row.groups[key] ?? 0);
                return { key, share: amount / row.totalMinor, color: colorOf(key) };
              })
              .filter((s) => s.share > 0)
          : undefined;
        return (
          <Bar
            key={row.key}
            label={xLabels.get(row.key) ?? row.key}
            value={strings.analytics.totals.row(
              money(row.totalMinor),
              Math.round((row.totalMinor / sum) * 100),
            )}
            fraction={row.totalMinor / rows[0].totalMinor}
            segments={segments}
          />
        );
      })}
      {rows.length > ROWS && (
        <Pressable
          onPress={() => setAllRows((value) => !value)}
          accessibilityRole="button"
          hitSlop={Spacing.two}>
          <ThemedText type="small" style={{ color: theme.tint }}>
            {allRows
              ? strings.analytics.totals.showFewer
              : strings.analytics.totals.showAll(rows.length)}
          </ThemedText>
        </Pressable>
      )}
      {legendBlock}
    </>
  );
}

/** The pickers a chart keeps on its card, set in the builder under "Switches on the card". */
function QuickControls({
  def,
  context,
  onChange,
}: {
  def: ChartDef;
  context: ChartContext;
  onChange: (def: ChartDef) => void;
}) {
  const quickX = def.quick.x;
  return (
    <>
      {def.quick.period && <PeriodPicker def={def} context={context} onChange={onChange} />}
      {quickX &&
        !isTimeAxis(def.x) &&
        (quickX.length <= 3 ? (
          <ChoiceChips
            options={quickX}
            value={quickX.includes(def.x) ? def.x : quickX[0]}
            onChange={(x) => onChange(withX(def, x))}
            label={(g) => strings.analytics.groupBy[g]}
          />
        ) : (
          <SelectField
            label={strings.analytics.charts.splitBy}
            options={quickX}
            value={quickX.includes(def.x) ? def.x : quickX[0]}
            onChange={(x) => onChange(withX(def, x))}
            optionLabel={(g) => strings.analytics.groupBy[g]}
          />
        ))}
      {def.quick.stack && (
        <SelectField
          label={strings.analytics.groupByLabel}
          options={stackOptions(def.x)}
          value={def.stack}
          onChange={(stack) => onChange({ ...def, stack })}
          optionLabel={stackLabel}
        />
      )}
    </>
  );
}

function MenuItem({
  label,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.menuItem,
        { borderColor: theme.separator },
        pressed && styles.pressed,
      ]}>
      <ThemedText
        style={{
          color: disabled ? theme.textSecondary : danger ? theme.danger : theme.text,
        }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** A card with a header (title, "?" help and the ⋯ menu) around its contents. */
function Card({
  title,
  help,
  menu,
  children,
}: {
  title: string;
  help?: string[];
  menu?: ReactNode;
  children: ReactNode;
}) {
  const theme = useTheme();
  const [showHelp, setShowHelp] = useState(false);
  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.header}>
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
              { backgroundColor: showHelp ? theme.tint : 'transparent', borderColor: theme.tint },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold" style={{ color: showHelp ? theme.onTint : theme.tint }}>
              ?
            </ThemedText>
          </Pressable>
        )}
        {menu}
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

/** One chart on the Analytics screen, with its switches and a ⋯ menu to edit, move or delete. */
export function ChartCard({
  def,
  context,
  first,
  last,
  loadingRates,
  onChange,
  onEdit,
  onMove,
  onDelete,
}: {
  def: ChartDef;
  context: ChartContext;
  first: boolean;
  last: boolean;
  loadingRates: boolean;
  onChange: (def: ChartDef) => void;
  onEdit: () => void;
  onMove: (by: number) => void;
  onDelete: () => void;
}) {
  const theme = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const title = chartTitle(def);
  const help = isTimeAxis(def.x)
    ? strings.analytics.charts.help
    : strings.analytics.charts.help.slice(-2);
  const ownFilter = FILTER_KINDS.filter((kind) => (def.filter[kind]?.length ?? 0) > 0).length;

  // iOS can't show the builder or a confirmation while the menu is still closing, so the choice
  // runs once it has gone.
  const pending = useRef<(() => void) | null>(null);
  const act = (run: () => void) => {
    setMenuOpen(false);
    if (Platform.OS === 'ios') pending.current = run;
    else run();
  };
  const afterClose = () => {
    const run = pending.current;
    pending.current = null;
    run?.();
  };
  const confirmDelete = () => {
    // Alert has no buttons on web, so delete straight away there.
    if (Platform.OS === 'web') return onDelete();
    Alert.alert(
      strings.analytics.charts.deleteTitle(title),
      def.builtIn
        ? strings.analytics.charts.deleteBuiltInMessage
        : strings.analytics.charts.deleteMessage,
      [
        { text: strings.analytics.charts.cancel, style: 'cancel' },
        { text: strings.analytics.charts.delete, style: 'destructive', onPress: onDelete },
      ],
    );
  };

  const menu = (
    <>
      <Pressable
        onPress={() => setMenuOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={strings.analytics.charts.menuLabel(title)}
        hitSlop={Spacing.two}
        style={({ pressed }) => [styles.menuButton, pressed && styles.pressed]}>
        <ThemedText type="smallBold" style={{ color: theme.tint }}>
          ⋯
        </ThemedText>
      </Pressable>
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onDismiss={afterClose}
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable
          style={styles.backdrop}
          onPress={() => setMenuOpen(false)}
          accessibilityRole="button"
          accessibilityLabel={strings.analytics.charts.cancel}>
          <View style={[styles.menu, { backgroundColor: theme.background }]}>
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.menuTitle}>
              {title}
            </ThemedText>
            <MenuItem label={strings.analytics.charts.edit} onPress={() => act(onEdit)} />
            <MenuItem
              label={strings.analytics.charts.moveUp}
              disabled={first}
              onPress={() => act(() => onMove(-1))}
            />
            <MenuItem
              label={strings.analytics.charts.moveDown}
              disabled={last}
              onPress={() => act(() => onMove(1))}
            />
            <MenuItem
              label={strings.analytics.charts.delete}
              danger
              onPress={() => act(confirmDelete)}
            />
          </View>
        </Pressable>
      </Modal>
    </>
  );

  return (
    <Card title={title} help={help} menu={menu}>
      <QuickControls def={def} context={context} onChange={onChange} />
      {ownFilter > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {strings.analytics.charts.ownFilter(ownFilter)}
        </ThemedText>
      )}
      <ChartBody def={def} context={context} onChange={onChange} />
      {loadingRates && (
        <ThemedText type="small" themeColor="textSecondary">
          {strings.analytics.loadingRates}
        </ThemedText>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  header: {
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
  menuButton: {
    minWidth: 28,
    height: 24,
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
  flex: {
    flex: 1,
  },
  barRow: {
    gap: Spacing.one,
  },
  barLabels: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    flexDirection: 'row',
    gap: 1,
    borderRadius: 4,
    overflow: 'hidden',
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
  details: {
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
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  menu: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
  },
  menuTitle: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  menuItem: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
  },
});
