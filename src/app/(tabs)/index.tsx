import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
import { ListFilterBar } from '@/components/list-filter-bar';
import { OpenReminders } from '@/components/open-reminders';
import { SelectField } from '@/components/select-field';
import { PaymentCalendar } from '@/components/payment-calendar';
import { SubscriptionRow } from '@/components/subscription-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { setAppSetting, type SubscriptionsView } from '@/db/settings';
import {
  useAppSettings,
  useLedgerInputs,
  useRates,
  useFormatTotal,
  useSubscriptions,
  useTotalsCurrency,
} from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { useToday } from '@/hooks/use-today';
import { strings } from '@/i18n/en';
import { inCurrency } from '@/lib/currency';
import { dueWithinMinor } from '@/lib/ledger';
import { DEFAULT_REMINDER_SETTINGS, openReminders } from '@/lib/reminders';
import {
  FILTERS_FROM,
  filterOptions,
  filterSubscriptions,
  isFiltering,
  LIST_ORDERS,
  NO_FILTER,
  orderSubscriptions,
  type ListFilter,
  type ListOrder,
} from '@/lib/list-filter';
import {
  formatMoney,
  monthlyCostMinor,
  monthlyTotalMinor,
  statusOn,
  type Subscription,
} from '@/lib/subscription';

/** One line of the list: a section header or a subscription. */
type ListItem =
  | { kind: 'header'; key: string; title: string; amount: string | null }
  | { kind: 'row'; key: string; subscription: Subscription; converted: string | null };

const VIEWS: SubscriptionsView[] = ['list', 'calendar'];

export default function SubscriptionsScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const settings = useAppSettings();
  const ledgerInputs = useLedgerInputs();
  // Kept here too so a tap answers at once; the choice is also saved for next time.
  const [viewChoice, setViewChoice] = useState<SubscriptionsView | null>(null);
  const view = viewChoice ?? settings?.subscriptionsView ?? 'list';
  const setView = (value: SubscriptionsView) => {
    setViewChoice(value);
    setAppSetting(db, 'subscriptionsView', value);
  };
  const subscriptions = useSubscriptions();
  const rates = useRates();
  const totalsCurrency = useTotalsCurrency();
  const formatTotal = useFormatTotal();
  const [showArchived, setShowArchived] = useState(false);
  // Filters and order are kept for next time too; the search text is not.
  const [filterChoice, setFilterChoice] = useState<ListFilter | null>(null);
  const filter = filterChoice ?? settings?.listFilter ?? NO_FILTER;
  const setFilter = (next: ListFilter) => {
    setFilterChoice(next);
    if (next.statuses !== filter.statuses || next.categories !== filter.categories)
      setAppSetting(db, 'listFilter', { ...next, query: '' });
  };
  const [orderChoice, setOrderChoice] = useState<ListOrder | null>(null);
  const order = orderChoice ?? settings?.listOrder ?? 'next';
  const setOrder = (value: ListOrder) => {
    setOrderChoice(value);
    setAppSetting(db, 'listOrder', value);
  };
  const today = useToday();

  const openNew = () => router.push('/subscription/new');
  const openEdit = (item: Subscription) =>
    router.push({ pathname: '/subscription/[id]', params: { id: String(item.id) } });

  const addButton = (
    <Pressable
      onPress={openNew}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.addButton,
        { backgroundColor: theme.tint },
        pressed && styles.pressed,
      ]}>
      <ThemedText type="smallBold" style={{ color: theme.onTint }}>
        + {strings.list.add}
      </ThemedText>
    </Pressable>
  );

  if (subscriptions === null) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <EmptyState title={strings.list.emptyTitle} message={strings.list.emptyMessage}>
        {addButton}
      </EmptyState>
    );
  }

  const current = subscriptions.filter((s) => !s.archived);
  const archived = subscriptions.filter((s) => s.archived);
  const activeCount = current.filter((s) => statusOn(s, today) === 'active').length;

  // Shown once the list is long, and kept while a filter is on so it can be cleared.
  const filtering = isFiltering(filter);
  const showFilters = current.length >= FILTERS_FROM || filtering;
  const options = filterOptions(current, today);
  const shownCurrent = filtering ? filterSubscriptions(current, filter, today) : current;
  // While filtering, archived matches are listed too, so an old subscription can be found.
  const shownArchived = filtering
    ? filterSubscriptions(archived, filter, today)
    : showArchived
      ? archived
      : [];
  // Totals in whole units unless Settings keeps cents; a row's own converted price keeps them.
  const money = (minor: number) => formatTotal(minor, totalsCurrency);
  const converted = inCurrency(current, rates, totalsCurrency);

  // Every subscription's amount in the totals currency, so rows compare and sort by cost.
  const inTotals = new Map(
    inCurrency(subscriptions, rates, totalsCurrency).map((s) => [s.id, s.amountMinor]),
  );
  const costOf = (sub: Subscription) =>
    monthlyCostMinor({ ...sub, amountMinor: inTotals.get(sub.id) ?? sub.amountMinor });
  const showConverted = settings?.rowConverted ?? true;
  const rowItem = (sub: Subscription): ListItem => {
    const amount = inTotals.get(sub.id);
    return {
      kind: 'row',
      key: String(sub.id),
      subscription: sub,
      converted:
        showConverted && sub.currency !== totalsCurrency && amount !== undefined
          ? strings.list.converted(formatMoney(amount, totalsCurrency))
          : null,
    };
  };
  const items: ListItem[] = [];
  for (const section of orderSubscriptions(shownCurrent, order, today, costOf)) {
    if (section.title !== null)
      items.push({
        kind: 'header',
        key: `h:${section.title}`,
        title: section.title || strings.list.noCategory,
        amount:
          section.monthlyMinor > 0 ? strings.list.sectionTotal(money(section.monthlyMinor)) : null,
      });
    items.push(...section.subscriptions.map(rowItem));
  }
  const archivedSection = orderSubscriptions(
    shownArchived,
    order === 'category' ? 'next' : order,
    today,
    costOf,
  );
  if (archivedSection.length > 0) {
    items.push({ kind: 'header', key: 'h:archived', title: strings.list.archived, amount: null });
    items.push(...archivedSection[0].subscriptions.map(rowItem));
  }
  const shownCount = shownCurrent.length + shownArchived.length;

  // Reminders that wait for Done, as of this moment rather than the start of today.
  const waiting = settings
    ? openReminders(
        current,
        new Date(),
        settings.reminders ?? DEFAULT_REMINDER_SETTINGS,
        new Set(settings.remindersDone),
      )
    : [];

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <ThemedText type="subtitle">{strings.list.title}</ThemedText>
        {addButton}
      </View>
      <View style={styles.total}>
        <ThemedText type="subtitle">{money(monthlyTotalMinor(converted))}</ThemedText>
        <ThemedText themeColor="textSecondary">
          {strings.list.perMonth} · {strings.list.activeCount(activeCount)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {strings.list.dueSoon(
            money(dueWithinMinor(converted, today, 7)),
            money(dueWithinMinor(converted, today, 30)),
          )}
        </ThemedText>
      </View>
      <OpenReminders
        reminders={waiting}
        subscriptions={current}
        today={today}
        onOpen={(id) => router.push({ pathname: '/subscription/[id]', params: { id: String(id) } })}
      />
      <ChoiceChips
        options={VIEWS}
        value={view}
        onChange={setView}
        label={(option) => strings.list.views[option]}
      />
      {showFilters && (
        <ListFilterBar
          filter={filter}
          onChange={setFilter}
          statuses={options.statuses}
          categories={options.categories}
        />
      )}
      {filtering && (
        <View style={styles.showingRow}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
            {strings.list.showing(
              shownCount,
              current.length + archived.length,
              money(monthlyTotalMinor(inCurrency(shownCurrent, rates, totalsCurrency))),
            )}
          </ThemedText>
          <Pressable
            onPress={() => setFilter(NO_FILTER)}
            accessibilityRole="button"
            hitSlop={Spacing.two}>
            <ThemedText type="small" style={{ color: theme.tint }}>
              {strings.list.clearFilters}
            </ThemedText>
          </Pressable>
        </View>
      )}
    </View>
  );

  if (view === 'calendar') {
    // The calendar follows the same filter as the list; archived ones keep their past payments.
    const ids = new Set(
      [...shownCurrent, ...(filtering ? shownArchived : archived)].map((s) => s.id),
    );
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView edges={['top']} style={styles.safeArea}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.list}>
            {header}
            {ledgerInputs === null ? (
              <ActivityIndicator />
            ) : (
              <PaymentCalendar
                inputs={ledgerInputs.filter((input) => ids.has(input.subscription.id))}
                rates={rates}
                currency={totalsCurrency}
                amounts={settings?.calendarAmounts ?? 'original'}
                today={today}
                onOpen={(id) =>
                  router.push({ pathname: '/subscription/[id]', params: { id: String(id) } })
                }
              />
            )}
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <FlatList
          data={items}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.list}
          renderItem={({ item }) =>
            item.kind === 'header' ? (
              <View style={styles.section}>
                <ThemedText type="smallBold" themeColor="textSecondary" style={styles.flex}>
                  {item.title}
                </ThemedText>
                {item.amount && (
                  <ThemedText type="small" themeColor="textSecondary">
                    {item.amount}
                  </ThemedText>
                )}
              </View>
            ) : (
              <SubscriptionRow
                subscription={item.subscription}
                converted={item.converted}
                today={today}
                onPress={() => openEdit(item.subscription)}
              />
            )
          }
          ListHeaderComponent={
            <>
              {header}
              <SelectField
                label={strings.list.orderLabel}
                options={LIST_ORDERS}
                value={order}
                onChange={setOrder}
                optionLabel={(option) => strings.list.orders[option]}
              />
            </>
          }
          ListEmptyComponent={
            <ThemedText themeColor="textSecondary" style={styles.noMatches}>
              {strings.list.noMatches}
            </ThemedText>
          }
          ListFooterComponent={
            archived.length > 0 && !filtering ? (
              <Pressable
                onPress={() => setShowArchived((value) => !value)}
                accessibilityRole="button"
                style={styles.archivedToggle}>
                <ThemedText type="small" style={{ color: theme.tint }}>
                  {showArchived
                    ? strings.list.hideArchived
                    : strings.list.showArchived(archived.length)}
                </ThemedText>
              </Pressable>
            ) : undefined
          }
        />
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
  list: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: TopTabInset + Spacing.three,
    paddingBottom: BottomTabInset + Spacing.four,
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  total: {
    gap: Spacing.half,
  },
  addButton: {
    alignSelf: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
  },
  pressed: {
    opacity: 0.7,
  },
  section: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  showingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  noMatches: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
  archivedToggle: {
    alignSelf: 'center',
    padding: Spacing.three,
  },
});
