/**
 * Charts on the Analytics tab: what each one shows (its definition, saved on the phone) and the
 * numbers it draws. Built by a guided builder (period, group by, stack by) rather than free axes.
 */
import {
  GROUP_BY_OPTIONS,
  monthKey,
  periodRange,
  spendingByMonth,
  type AmountMode,
  type ChargeFilter,
  type GroupBy,
  type Stacked,
  type TotalsPeriod,
} from '@/lib/analytics';
import type { Charge } from '@/lib/ledger';
import type { Converter } from '@/lib/rate-history';

/** Steps of time along the bottom of a bar chart. */
export type TimeAxis = 'month' | 'quarter' | 'year';
export const TIME_AXES: readonly TimeAxis[] = ['month', 'quarter', 'year'];

/** What each bar (or row) stands for: a step of time, or a group such as a category. */
export type ChartAxis = TimeAxis | GroupBy;
export const CHART_AXES: readonly ChartAxis[] = [...TIME_AXES, ...GROUP_BY_OPTIONS];

/** What the colours inside each bar stand for. */
export type StackBy = 'none' | GroupBy;

/** The ready-made charts; a definition remembers which one it started as. */
export type BuiltInChart = 'perMonth' | 'totals' | 'byMethod';
export const BUILT_IN_CHARTS: readonly BuiltInChart[] = ['perMonth', 'totals', 'byMethod'];

/** Planned months a chart adds after the current month when you switch them on, to start with. */
export const DEFAULT_PLANNED_MONTHS = 6;
/** The most planned months a chart can add; the screen builds charges up to this far ahead. */
export const MAX_PLANNED_MONTHS = 24;

export type ChartDef = {
  id: string;
  /** Set when this chart started as one of the ready-made ones. */
  builtIn?: BuiltInChart;
  /** Your own name for it; empty means a name made from what it shows. */
  title: string;
  /** Bars along the bottom (or rows, for a group). */
  x: ChartAxis;
  /** Colours inside each bar. Never the same as `x`. */
  stack: StackBy;
  period: TotalsPeriod;
  /** The custom period's first and last month, `YYYY-MM`. */
  from?: string;
  to?: string;
  /** How many months of planned charges after the current month to add; 0 adds none. */
  planned: number;
  /** "screen" follows the When paid / Spread toggle at the top of Analytics. */
  mode: 'screen' | AmountMode;
  /** This chart's own filter; it narrows what the screen's filter already lets through. */
  filter: ChargeFilter;
  /** Legend items switched off, per stack kind. */
  hidden: Partial<Record<GroupBy, string[]>>;
  /** Groups you picked to get their own colour, per stack kind. Missing means the biggest. */
  picked: Partial<Record<GroupBy, string[]>>;
  /** Groups left out of the chart entirely, per stack kind. */
  excluded: Partial<Record<GroupBy, string[]>>;
  /** Pickers shown on the card itself, so a common switch needs no trip to the builder. */
  quick: {
    period?: boolean;
    /** Choices for "Split by" on the card; two or three show as chips. */
    x?: GroupBy[];
    stack?: boolean;
  };
};

export function isTimeAxis(axis: ChartAxis): axis is TimeAxis {
  return (TIME_AXES as readonly string[]).includes(axis);
}

/** Stack choices that make sense with `x`: none, or any grouping other than `x` itself. */
export function stackOptions(x: ChartAxis): StackBy[] {
  return ['none', ...GROUP_BY_OPTIONS.filter((g) => g !== x)];
}

function blank(id: string): ChartDef {
  return {
    id,
    title: '',
    x: 'month',
    stack: 'category',
    period: 'year',
    planned: 0,
    mode: 'screen',
    filter: {},
    hidden: {},
    picked: {},
    excluded: {},
    quick: {},
  };
}

/** A new chart for the builder: spending per month by category over the last 12 months. */
export function newChart(id: string): ChartDef {
  return blank(id);
}

/** A ready-made chart, as it starts out. */
export function builtInChart(kind: BuiltInChart): ChartDef {
  const id = `builtin-${kind}`;
  switch (kind) {
    case 'perMonth':
      return {
        ...blank(id),
        builtIn: kind,
        planned: DEFAULT_PLANNED_MONTHS,
        quick: { stack: true },
      };
    case 'totals':
      return {
        ...blank(id),
        builtIn: kind,
        x: 'category',
        stack: 'none',
        quick: { period: true, x: [...GROUP_BY_OPTIONS] },
      };
    case 'byMethod':
      return {
        ...blank(id),
        builtIn: kind,
        x: 'paymentMethod',
        stack: 'none',
        quick: { x: ['paymentMethod', 'country'] },
      };
  }
}

/** What the Analytics screen kept before charts could be customized. */
export type LegacyChartSettings = {
  groupBy: GroupBy;
  hidden: Partial<Record<GroupBy, string[]>>;
  picked: Partial<Record<GroupBy, string[]>>;
  excluded: Partial<Record<GroupBy, string[]>>;
  totals: { groupBy: GroupBy; period: TotalsPeriod; from?: string; to?: string };
};

/**
 * The charts for someone who has not changed any yet: the three ready-made ones, keeping the
 * choices made on Spent per month and Total spent before charts could be customized.
 */
export function defaultCharts(legacy?: LegacyChartSettings): ChartDef[] {
  const [perMonth, totals, byMethod] = BUILT_IN_CHARTS.map(builtInChart);
  if (!legacy) return [perMonth, totals, byMethod];
  return [
    {
      ...perMonth,
      stack: legacy.groupBy,
      hidden: legacy.hidden,
      picked: legacy.picked,
      excluded: legacy.excluded,
    },
    {
      ...totals,
      x: legacy.totals.groupBy,
      period: legacy.totals.period,
      from: legacy.totals.from,
      to: legacy.totals.to,
    },
    byMethod,
  ];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/**
 * Saved charts read back safely: anything missing or unknown (from an older or newer version, or
 * an edited backup) falls back to a default, and a chart that can't be read is dropped.
 */
export function normalizeCharts(raw: unknown): ChartDef[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const result: ChartDef[] = [];
  for (const item of raw) {
    if (!isRecord(item) || typeof item.id !== 'string' || seen.has(item.id)) continue;
    seen.add(item.id);
    const base = blank(item.id);
    const x = oneOf(CHART_AXES, item.x, base.x);
    const stack = oneOf(stackOptions(x), item.stack, 'none');
    const quick = isRecord(item.quick) ? item.quick : {};
    const quickX = Array.isArray(quick.x)
      ? quick.x.filter((g): g is GroupBy => GROUP_BY_OPTIONS.includes(g as GroupBy))
      : undefined;
    result.push({
      ...base,
      builtIn: BUILT_IN_CHARTS.includes(item.builtIn as BuiltInChart)
        ? (item.builtIn as BuiltInChart)
        : undefined,
      title: typeof item.title === 'string' ? item.title : '',
      x,
      stack,
      period: oneOf(['month', 'quarter', 'year', 'all', 'custom'] as const, item.period, 'year'),
      from: typeof item.from === 'string' ? item.from : undefined,
      to: typeof item.to === 'string' ? item.to : undefined,
      planned: readPlanned(item.planned),
      mode: oneOf(['screen', 'paid', 'spread'] as const, item.mode, 'screen'),
      filter: isRecord(item.filter) ? (item.filter as ChargeFilter) : {},
      hidden: isRecord(item.hidden) ? (item.hidden as ChartDef['hidden']) : {},
      picked: isRecord(item.picked) ? (item.picked as ChartDef['picked']) : {},
      excluded: isRecord(item.excluded) ? (item.excluded as ChartDef['excluded']) : {},
      quick: {
        period: quick.period === true || undefined,
        stack: quick.stack === true || undefined,
        x: quickX && quickX.length > 1 ? quickX : undefined,
      },
    });
  }
  return result;
}

/** Planned months read back: a whole number from 0 to the most allowed; `true` from the first version meant 6. */
function readPlanned(value: unknown): number {
  if (value === true) return DEFAULT_PLANNED_MONTHS;
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.min(MAX_PLANNED_MONTHS, Math.max(0, Math.round(value)));
}

/** The ready-made charts you deleted, so they can be brought back. */
export function missingBuiltIns(charts: ChartDef[]): BuiltInChart[] {
  const present = new Set(charts.map((c) => c.builtIn));
  return BUILT_IN_CHARTS.filter((kind) => !present.has(kind));
}

/** Moves the chart at `index` by `by` places, keeping it inside the list. */
export function moveChart(charts: ChartDef[], index: number, by: number): ChartDef[] {
  const target = Math.min(Math.max(index + by, 0), charts.length - 1);
  if (target === index) return charts;
  const next = [...charts];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

/** One bar (or row) of a chart. */
export type ChartBucket = Stacked & {
  key: string;
  /** For a step of time, its first month. */
  start?: Date;
  /** True when every month in it is after the current one. */
  ahead: boolean;
};

/** "Q1 2026" style key of the quarter a month is in. */
function quarterKey(date: Date): string {
  return `${date.getFullYear()}-Q${Math.floor(date.getMonth() / 3) + 1}`;
}

function timeKey(date: Date, axis: TimeAxis): string {
  if (axis === 'year') return String(date.getFullYear());
  if (axis === 'quarter') return quarterKey(date);
  return monthKey(date);
}

function timeStart(date: Date, axis: TimeAxis): Date {
  if (axis === 'year') return new Date(date.getFullYear(), 0, 1);
  if (axis === 'quarter')
    return new Date(date.getFullYear(), Math.floor(date.getMonth() / 3) * 3, 1);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function add(target: Record<string, number>, key: string, amount: number) {
  target[key] = (target[key] ?? 0) + amount;
}

/** Joins the X group and the stack group into one key for `spendingByMonth`. */
const SEP = '\u0000';

/** The months a chart covers: its period, plus the planned months after it when asked. */
export function chartRange(
  def: Pick<ChartDef, 'period' | 'from' | 'to' | 'planned'>,
  today: Date,
  charges: Charge[],
): { from: Date; months: number } {
  const range = periodRange(def.period, today, charges, def);
  if (def.planned <= 0) return range;
  // Planned months follow the current month; a custom period that already reaches past it
  // keeps its own end.
  const current = new Date(today.getFullYear(), today.getMonth(), 1);
  const end = new Date(range.from.getFullYear(), range.from.getMonth() + range.months - 1, 1);
  const plannedEnd = new Date(
    current.getFullYear(),
    current.getMonth() + Math.min(def.planned, MAX_PLANNED_MONTHS),
    1,
  );
  if (end >= plannedEnd) return range;
  const months =
    (plannedEnd.getFullYear() - range.from.getFullYear()) * 12 +
    plannedEnd.getMonth() -
    range.from.getMonth() +
    1;
  return { from: range.from, months };
}

/**
 * The bars of a chart. Steps of time come in order, with empty ones kept so gaps show; groups
 * come biggest first, without empty ones. Each bar is split by `stackOf` (one '' group when the
 * chart has no stack). Amounts are rounded to minor units per month before adding up.
 */
export function chartBuckets(
  charges: Charge[],
  convert: Converter,
  options: {
    x: ChartAxis;
    from: Date;
    months: number;
    mode: AmountMode;
    today: Date;
    /** The group key of a charge for `x`, when `x` is a group. */
    xOf: (charge: Charge) => string;
    stackOf: (charge: Charge) => string;
  },
): ChartBucket[] {
  const { x, from, months, mode, today } = options;
  const current = new Date(today.getFullYear(), today.getMonth(), 1);
  if (isTimeAxis(x)) {
    const series = spendingByMonth(charges, convert, {
      from,
      months,
      mode,
      groupOf: options.stackOf,
    });
    const buckets: ChartBucket[] = [];
    for (const month of series) {
      const key = timeKey(month.month, x);
      let bucket = buckets[buckets.length - 1];
      if (!bucket || bucket.key !== key) {
        bucket = { key, start: timeStart(month.month, x), ahead: true, totalMinor: 0, groups: {} };
        buckets.push(bucket);
      }
      bucket.totalMinor += month.totalMinor;
      if (month.month <= current) bucket.ahead = false;
      for (const [group, amount] of Object.entries(month.groups)) add(bucket.groups, group, amount);
    }
    return buckets;
  }
  const series = spendingByMonth(charges, convert, {
    from,
    months,
    mode,
    groupOf: (c) => `${options.xOf(c)}${SEP}${options.stackOf(c)}`,
  });
  const byKey = new Map<string, ChartBucket>();
  for (const month of series) {
    for (const [joined, amount] of Object.entries(month.groups)) {
      const [key, group] = joined.split(SEP);
      let bucket = byKey.get(key);
      if (!bucket) {
        bucket = { key, ahead: false, totalMinor: 0, groups: {} };
        byKey.set(key, bucket);
      }
      bucket.totalMinor += amount;
      add(bucket.groups, group, amount);
    }
  }
  return [...byKey.values()]
    .filter((b) => b.totalMinor > 0)
    .sort((a, b) => b.totalMinor - a.totalMinor || a.key.localeCompare(b.key));
}

/** The bar for the current month (or the step of time it falls in), else the last one. */
export function currentBucket(buckets: ChartBucket[], today: Date): number {
  const current = new Date(today.getFullYear(), today.getMonth(), 1);
  for (let i = buckets.length - 1; i >= 0; i--) {
    const start = buckets[i].start;
    if (start && start <= current) return i;
  }
  return Math.max(0, buckets.length - 1);
}
