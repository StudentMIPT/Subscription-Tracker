import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { SubscriptionForm, initialFormValues } from '@/components/subscription-form';
import { ThemedView } from '@/components/themed-view';
import { BASE_CURRENCY } from '@/constants/currency';
import { createSubscription } from '@/db/subscriptions';
import { useCategories } from '@/hooks/use-subscriptions';
import { strings } from '@/i18n/en';
import { toDateString } from '@/lib/subscription';

export default function NewSubscriptionScreen() {
  const db = useSQLiteContext();
  const categories = useCategories();

  if (categories.length === 0) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }

  return (
    <SubscriptionForm
      title={strings.form.newTitle}
      initialValues={initialFormValues(null, {
        nextChargeDate: toDateString(new Date()),
        category: categories[0],
      })}
      categories={categories}
      currency={BASE_CURRENCY}
      onCancel={() => router.back()}
      onSubmit={async (input) => {
        await createSubscription(db, input);
        router.back();
      }}
    />
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
