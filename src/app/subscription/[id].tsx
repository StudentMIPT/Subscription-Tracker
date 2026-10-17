import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import { SubscriptionForm, initialFormValues } from '@/components/subscription-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import {
  deleteSubscription,
  setSubscriptionArchived,
  updateSubscription,
} from '@/db/subscriptions';
import { useCategories, useCurrencyOptions, useSubscription } from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { toDateString, upcomingChargeDate } from '@/lib/subscription';

export default function EditSubscriptionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const subscriptionId = Number(id);
  const db = useSQLiteContext();
  const theme = useTheme();
  const subscription = useSubscription(subscriptionId);
  const categories = useCategories();
  const currencyOptions = useCurrencyOptions();

  if (subscription === undefined || categories.length === 0) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  if (subscription === null) {
    return <EmptyState title={strings.form.editTitle} message={strings.form.notFound} />;
  }

  const archive = async () => {
    await setSubscriptionArchived(db, subscriptionId, !subscription.archived);
    router.back();
  };

  const remove = async () => {
    await deleteSubscription(db, subscriptionId);
    router.back();
  };

  const confirmDelete = () => {
    // Alert has no buttons on web, so delete straight away there.
    if (Platform.OS === 'web') {
      remove();
      return;
    }
    Alert.alert(strings.form.deleteConfirmTitle, strings.form.deleteConfirmMessage, [
      { text: strings.form.cancel, style: 'cancel' },
      { text: strings.form.delete, style: 'destructive', onPress: remove },
    ]);
  };

  // Show the next charge that is still ahead, not a date that has already passed.
  const nextCharge = upcomingChargeDate(subscription, new Date());

  return (
    <SubscriptionForm
      title={strings.form.editTitle}
      initialValues={initialFormValues(
        {
          ...subscription,
          nextChargeDate: nextCharge ? toDateString(nextCharge) : subscription.nextChargeDate,
        },
        { nextChargeDate: subscription.nextChargeDate, category: subscription.category },
      )}
      categories={categories}
      {...currencyOptions}
      onCancel={() => router.back()}
      onSubmit={async (input) => {
        await updateSubscription(db, subscriptionId, input);
        router.back();
      }}
      footer={
        <View style={styles.actions}>
          <Pressable
            onPress={archive}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.action,
              { backgroundColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText style={{ color: theme.tint }}>
              {subscription.archived ? strings.form.unarchive : strings.form.archive}
            </ThemedText>
          </Pressable>
          <Pressable
            onPress={confirmDelete}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.action,
              { backgroundColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText themeColor="danger">{strings.form.delete}</ThemedText>
          </Pressable>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    gap: Spacing.two,
  },
  action: {
    alignItems: 'center',
    paddingVertical: Spacing.three - Spacing.one,
    borderRadius: Spacing.three,
  },
  pressed: {
    opacity: 0.7,
  },
});
