import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/empty-state';
import { SubscriptionRow } from '@/components/subscription-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing, TopTabInset } from '@/constants/theme';
import { useRates, useSubscriptions, useTotalsCurrency } from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { inCurrency } from '@/lib/currency';
import {
  formatMoney,
  monthlyTotalMinor,
  sortForList,
  statusOn,
  type Subscription,
} from '@/lib/subscription';

export default function SubscriptionsScreen() {
  const theme = useTheme();
  const subscriptions = useSubscriptions();
  const rates = useRates();
  const totalsCurrency = useTotalsCurrency();
  const [showArchived, setShowArchived] = useState(false);
  const today = new Date();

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

  const current = sortForList(
    subscriptions.filter((s) => !s.archived),
    today,
  );
  const archived = sortForList(
    subscriptions.filter((s) => s.archived),
    today,
  );
  const activeCount = current.filter((s) => statusOn(s, today) === 'active').length;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <FlatList
          data={showArchived ? [...current, ...archived] : current}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item, index }) => (
            <>
              {item.archived && index === current.length && (
                <ThemedText type="smallBold" themeColor="textSecondary" style={styles.section}>
                  {strings.list.archived}
                </ThemedText>
              )}
              <SubscriptionRow subscription={item} today={today} onPress={() => openEdit(item)} />
            </>
          )}
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <ThemedText type="subtitle">{strings.list.title}</ThemedText>
                {addButton}
              </View>
              <View style={styles.total}>
                <ThemedText type="subtitle">
                  {formatMoney(
                    monthlyTotalMinor(inCurrency(current, rates, totalsCurrency)),
                    totalsCurrency,
                  )}
                </ThemedText>
                <ThemedText themeColor="textSecondary">
                  {strings.list.perMonth} · {strings.list.activeCount(activeCount)}
                </ThemedText>
              </View>
            </View>
          }
          ListFooterComponent={
            archived.length > 0 ? (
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
    marginTop: Spacing.three,
    marginBottom: Spacing.two,
  },
  archivedToggle: {
    alignSelf: 'center',
    padding: Spacing.three,
  },
});
