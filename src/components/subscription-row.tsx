import { Pressable, StyleSheet, View } from 'react-native';

import { SubscriptionIcon } from '@/components/subscription-icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { describeBilling, strings } from '@/i18n/en';
import { formatDay } from '@/lib/history';
import {
  daysBetween,
  formatMoney,
  paidUntil,
  statusOn,
  stopsPaying,
  upcomingChargeDate,
  type Subscription,
} from '@/lib/subscription';
import { formatDate } from '@/lib/locale';

type SubscriptionRowProps = {
  subscription: Subscription;
  /** The amount in the totals currency, like "≈ $9.85", for a row paid in another currency. */
  converted?: string | null;
  today: Date;
  onPress: () => void;
};

export function chargeLabel(subscription: Subscription, today: Date): string {
  if (stopsPaying(subscription.status)) {
    const stop = paidUntil(subscription);
    // Cancelled from a later date: say when it ends.
    if (stop && stop > today) return strings.row.endsOn(formatDay(subscription.statusSince));
    return strings.statuses[subscription.status];
  }
  const next = upcomingChargeDate(subscription, today);
  if (!next) return strings.row.noDate;
  const days = daysBetween(today, next);
  if (days === 0) return strings.row.today;
  if (days === 1) return strings.row.tomorrow;
  if (days <= 30) return strings.row.inDays(days);
  return formatDate(next, {
    month: 'short',
    day: true,
    year: next.getFullYear() !== today.getFullYear(),
  });
}

export function SubscriptionRow({ subscription, converted, today, onPress }: SubscriptionRowProps) {
  const theme = useTheme();
  const inactive = statusOn(subscription, today) !== 'active' && subscription.status !== 'trial';
  const details = [
    subscription.subcategory || subscription.category,
    describeBilling(subscription.billingCount, subscription.billingUnit),
  ];
  if (subscription.plan) details.unshift(subscription.plan);
  if (subscription.status === 'trial') details.unshift(strings.statuses.trial);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}>
      <View style={inactive && styles.inactive}>
        <SubscriptionIcon name={subscription.name} icon={subscription.icon} />
      </View>
      <View style={[styles.main, inactive && styles.inactive]}>
        <ThemedText numberOfLines={1}>{subscription.name}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {details.join(' · ')}
        </ThemedText>
      </View>
      <View style={[styles.side, inactive && styles.inactive]}>
        <ThemedText>
          {subscription.variableAmount
            ? strings.payments.approx(formatMoney(subscription.amountMinor, subscription.currency))
            : formatMoney(subscription.amountMinor, subscription.currency)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {converted
            ? `${converted} · ${chargeLabel(subscription, today)}`
            : chargeLabel(subscription, today)}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three - Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
  main: {
    flex: 1,
    gap: Spacing.half,
  },
  side: {
    alignItems: 'flex-end',
    gap: Spacing.half,
  },
  inactive: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.7,
  },
});
