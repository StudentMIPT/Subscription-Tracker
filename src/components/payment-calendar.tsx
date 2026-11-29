import { getCalendars } from 'expo-localization';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SubscriptionIcon } from '@/components/subscription-icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useFormatTotal } from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import {
  calendarMonth,
  compactAmount,
  monthStart,
  weekdayOrder,
  type CalendarCharge,
  type CalendarDay,
} from '@/lib/calendar';
import { currencySymbol, formatWithSymbol, type Rates } from '@/lib/currency';
import type { CalendarAmounts } from '@/db/settings';
import type { LedgerInput } from '@/lib/ledger';
import { formatMoney, parseDateString, toDateString } from '@/lib/subscription';
import { formatDate } from '@/lib/locale';

type PaymentCalendarProps = {
  /** The subscriptions to show, with their past plans and logged bills. */
  inputs: LedgerInput[];
  rates: Rates;
  /** The totals currency: day amounts and the month's figures are shown in it. */
  currency: string;
  /**
   * `original` shows each payment in the currency it is paid in (₾55); `converted` shows day and
   * payment amounts in the totals currency too. The month's figures are always in the totals
   * currency, since they add up different currencies.
   */
  amounts: CalendarAmounts;
  today: Date;
  onOpen: (subscriptionId: number) => void;
};

/** A reference Sunday, to name weekdays by index. */
const SUNDAY = new Date(2026, 0, 4);

function firstWeekday(): number {
  try {
    return getCalendars()[0]?.firstWeekday ?? 1;
  } catch {
    return 1;
  }
}

function weekdayName(index: number, width: 'narrow' | 'short'): string {
  const date = new Date(SUNDAY.getFullYear(), SUNDAY.getMonth(), SUNDAY.getDate() + index);
  return date.toLocaleDateString('en-US', { weekday: width });
}

function dayTitle(date: string): string {
  const parsed = parseDateString(date);
  return parsed ? formatDate(parsed, { weekday: 'short', month: 'short', day: true }) : date;
}

/**
 * A month of payments: a grid with each day's total in the totals currency, and below it the
 * payments of the chosen day, or of the whole month. Past payments come from history and logged
 * bills, later ones from each schedule.
 */
/** Currencies a day cell lists before "+N" in `original` mode. */
const CELL_CURRENCIES = 2;

export function PaymentCalendar({
  inputs,
  rates,
  currency,
  amounts,
  today,
  onOpen,
}: PaymentCalendarProps) {
  const theme = useTheme();
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [showPaid, setShowPaid] = useState(false);
  const weekStart = firstWeekday();
  const order = weekdayOrder(weekStart);
  const month = monthStart(today, offset);
  const shown = calendarMonth(inputs, month, today, rates, currency, weekStart);
  const todayKey = toDateString(today);
  const money = (minor: number) => formatMoney(minor, currency);
  const formatTotal = useFormatTotal();
  /** The month's figures are totals: whole units unless Settings keeps cents. */
  const total = (minor: number) => formatTotal(minor, currency);
  const original = amounts === 'original';
  /** What a day adds up to: per currency paid in, or in the totals currency. */
  const dayTotal = (day: CalendarDay) =>
    original
      ? day.byCurrency.map((a) => formatWithSymbol(a.amountMinor, a.currency)).join(' · ')
      : money(day.totalMinor);
  /** The short amounts under a day's number. */
  const cellLines = (day: CalendarDay): string[] => {
    if (!original) return [compactAmount(day.totalMinor)];
    const lines = day.byCurrency.slice(0, CELL_CURRENCIES).map((a) => {
      const symbol = currencySymbol(a.currency);
      return symbol
        ? `${symbol}${compactAmount(a.amountMinor)}`
        : `${a.currency} ${compactAmount(a.amountMinor)}`;
    });
    const more = day.byCurrency.length - CELL_CURRENCIES;
    if (more > 0) lines.push(`+${more}`);
    return lines;
  };
  const byId = new Map(inputs.map((i) => [i.subscription.id, i.subscription]));

  const goTo = (next: number) => {
    setOffset(next);
    setSelected(null);
    setShowPaid(false);
  };

  const monthLabel = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const summary =
    shown.paidMinor > 0 && shown.dueMinor > 0
      ? strings.calendar.paidAndDue(total(shown.paidMinor), total(shown.dueMinor))
      : shown.paidMinor > 0
        ? strings.calendar.paid(total(shown.paidMinor))
        : shown.dueMinor > 0
          ? strings.calendar.due(total(shown.dueMinor))
          : strings.calendar.nothing;

  const selectedDay = selected
    ? (shown.weeks.flat().find((d) => d?.date === selected) ?? null)
    : null;
  // This month lists what is still due first; the days already paid are one tap away.
  const paidDays = offset === 0 ? shown.chargeDays.filter((d) => d.date < todayKey) : [];
  const hidePaid = offset === 0 && !showPaid && paidDays.length > 0;
  const listDays: CalendarDay[] = selectedDay
    ? [selectedDay]
    : hidePaid
      ? shown.chargeDays.filter((d) => d.date >= todayKey)
      : shown.chargeDays;

  const arrow = (label: string, glyph: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={Spacing.two}
      style={({ pressed }) => [
        styles.arrow,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <ThemedText style={{ color: theme.tint }}>{glyph}</ThemedText>
    </Pressable>
  );

  const cell = (day: CalendarDay | null, index: number) => {
    if (!day) return <View key={`empty-${index}`} style={styles.cell} />;
    const isToday = day.date === todayKey;
    const isSelected = day.date === selected;
    const hasCharges = day.charges.length > 0;
    const allPast = hasCharges && day.charges.every((c) => c.past);
    return (
      <Pressable
        key={day.date}
        onPress={() => setSelected(isSelected ? null : day.date)}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
        accessibilityLabel={strings.calendar.dayLabel(
          dayTitle(day.date),
          hasCharges ? dayTotal(day) : null,
        )}
        style={({ pressed }) => [
          styles.cell,
          hasCharges && { backgroundColor: theme.backgroundElement },
          isSelected && { backgroundColor: theme.backgroundSelected },
          pressed && styles.pressed,
        ]}>
        <View style={[styles.dayNumber, isToday && { backgroundColor: theme.tint }]}>
          <ThemedText
            type={hasCharges ? 'smallBold' : 'small'}
            style={isToday ? { color: theme.onTint } : undefined}
            themeColor={isToday ? undefined : day.date < todayKey ? 'textSecondary' : 'text'}>
            {day.day}
          </ThemedText>
        </View>
        {(hasCharges ? cellLines(day) : [' ']).map((line, i) => (
          <ThemedText
            key={i}
            type="small"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={[styles.cellAmount, { color: allPast ? theme.textSecondary : theme.tint }]}>
            {line}
          </ThemedText>
        ))}
      </Pressable>
    );
  };

  const chargeRow = (charge: CalendarCharge, index: number) => {
    const converted = !original && charge.currency !== currency;
    const price = original
      ? formatWithSymbol(charge.amountMinor, charge.currency)
      : formatMoney(charge.amountMinor, charge.currency);
    // A bill that changes every time is only an estimate until it is logged.
    const estimate = !charge.logged && byId.get(charge.subscriptionId)?.variableAmount === true;
    const tags = [charge.past ? strings.calendar.paidTag : null];
    if (charge.logged) tags.push(strings.calendar.loggedTag);
    const detail = [...tags.filter(Boolean), converted ? money(charge.shownMinor) : null]
      .filter(Boolean)
      .join(' · ');
    return (
      <Pressable
        key={`${charge.subscriptionId}-${index}`}
        onPress={() => onOpen(charge.subscriptionId)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.charge,
          { backgroundColor: theme.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <View style={charge.past && styles.past}>
          <SubscriptionIcon
            name={charge.name}
            icon={byId.get(charge.subscriptionId)?.icon ?? ''}
            size={32}
          />
        </View>
        <ThemedText numberOfLines={1} style={[styles.flex, charge.past && styles.past]}>
          {charge.name}
        </ThemedText>
        <View style={[styles.side, charge.past && styles.past]}>
          <ThemedText>{estimate ? strings.payments.approx(price) : price}</ThemedText>
          {detail !== '' && (
            <ThemedText type="small" themeColor="textSecondary">
              {detail}
            </ThemedText>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.monthRow}>
        {arrow(strings.calendar.previousMonth, '‹', () => goTo(offset - 1))}
        <View style={styles.monthTitle}>
          <ThemedText type="smallBold">{monthLabel}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {summary}
          </ThemedText>
        </View>
        {offset !== 0 && (
          <Pressable onPress={() => goTo(0)} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {strings.calendar.thisMonth}
            </ThemedText>
          </Pressable>
        )}
        {arrow(strings.calendar.nextMonth, '›', () => goTo(offset + 1))}
      </View>

      <View style={styles.week}>
        {order.map((weekday) => (
          <ThemedText
            key={weekday}
            type="small"
            themeColor="textSecondary"
            accessibilityLabel={weekdayName(weekday, 'short')}
            style={styles.weekday}>
            {weekdayName(weekday, 'narrow')}
          </ThemedText>
        ))}
      </View>
      {shown.weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((day, d) => cell(day, w * 7 + d))}
        </View>
      ))}

      <View style={styles.agenda}>
        {selectedDay && (
          <Pressable
            onPress={() => setSelected(null)}
            accessibilityRole="button"
            hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {strings.calendar.showMonth}
            </ThemedText>
          </Pressable>
        )}
        {!selectedDay && paidDays.length > 0 && (
          <Pressable
            onPress={() => setShowPaid((value) => !value)}
            accessibilityRole="button"
            hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {showPaid
                ? strings.calendar.hidePaid
                : strings.calendar.showPaid(paidDays.reduce((n, d) => n + d.charges.length, 0))}
            </ThemedText>
          </Pressable>
        )}
        {listDays.length === 0 || listDays.every((d) => d.charges.length === 0) ? (
          <ThemedText themeColor="textSecondary" style={styles.nothing}>
            {selectedDay
              ? strings.calendar.nothingOnDay
              : hidePaid
                ? strings.calendar.nothingLeft
                : strings.calendar.nothing}
          </ThemedText>
        ) : (
          listDays.map((day) => (
            <View key={day.date} style={styles.dayGroup}>
              <View style={styles.dayHeader}>
                <ThemedText
                  type="smallBold"
                  themeColor={day.date < todayKey ? 'textSecondary' : 'text'}>
                  {day.date === todayKey ? strings.row.today : dayTitle(day.date)}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {dayTotal(day)}
                </ThemedText>
              </View>
              {day.charges.map(chargeRow)}
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  monthTitle: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.half,
  },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  week: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  weekday: {
    flex: 1,
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: Spacing.half,
    alignItems: 'center',
    paddingVertical: Spacing.one,
    borderRadius: Spacing.two,
    minHeight: 52,
    gap: Spacing.half,
  },
  dayNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellAmount: {
    fontSize: 11,
    lineHeight: 14,
  },
  agenda: {
    gap: Spacing.three,
    marginTop: Spacing.three,
  },
  dayGroup: {
    gap: Spacing.two,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  charge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
  side: {
    alignItems: 'flex-end',
    gap: Spacing.half,
  },
  flex: {
    flex: 1,
  },
  past: {
    opacity: 0.55,
  },
  nothing: {
    textAlign: 'center',
    paddingVertical: Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
});
