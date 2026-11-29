import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { CurrencyPicker } from '@/components/currency-picker';
import { DateField } from '@/components/date-field';
import { EmptyState } from '@/components/empty-state';
import { Field, HeaderButton, Input, Suggestions } from '@/components/subscription-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { rememberPaymentMethod } from '@/db/payment-methods';
import { changePlan, schedulePlanChange } from '@/db/subscriptions';
import { useFormOptions, useSubscription } from '@/hooks/use-subscriptions';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { describePlan, formatDay } from '@/lib/history';
import {
  BILLING_PRESETS,
  BILLING_UNITS,
  formatAmountInput,
  parseAmount,
  parseDateString,
  presetFor,
  suggest,
  toDateString,
  type BillingPreset,
  type BillingUnit,
  type Subscription,
} from '@/lib/subscription';

const PRESETS: BillingPreset[] = ['weekly', 'monthly', 'quarterly', 'yearly', 'custom'];

type Errors = Partial<Record<'price' | 'count' | 'date', string>>;

export default function ChangePlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const subscription = useSubscription(Number(id));

  if (subscription === undefined) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator />
      </ThemedView>
    );
  }
  if (subscription === null) {
    return <EmptyState title={strings.changePlan.title} message={strings.form.notFound} />;
  }
  return <ChangePlanForm subscription={subscription} />;
}

function ChangePlanForm({ subscription }: { subscription: Subscription }) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { favouriteCurrencies, currenciesInUse, hasRate, paymentMethods } = useFormOptions();
  // A change already scheduled opens for editing; otherwise start from the current plan.
  const scheduled = subscription.scheduledPlan;
  const start = scheduled ?? subscription;
  const [plan, setPlan] = useState(start.plan);
  const [price, setPrice] = useState(formatAmountInput(start.amountMinor));
  const [currency, setCurrency] = useState(start.currency);
  const [preset, setPreset] = useState(presetFor(start.billingCount, start.billingUnit));
  const [customCount, setCustomCount] = useState(String(start.billingCount));
  const [customUnit, setCustomUnit] = useState<BillingUnit>(start.billingUnit);
  const [paymentMethod, setPaymentMethod] = useState(start.paymentMethod);
  const [startsOn, setStartsOn] = useState(scheduled?.startsOn ?? toDateString(new Date()));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  async function save() {
    const next: Errors = {};
    const amountMinor = parseAmount(price);
    if (amountMinor === null || amountMinor <= 0) next.price = strings.form.errors.price;
    const { count, unit } =
      preset === 'custom'
        ? { count: Number(customCount), unit: customUnit }
        : BILLING_PRESETS[preset];
    if (!/^\d+$/.test(String(count)) || count < 1 || count > 999) {
      next.count = strings.form.errors.count;
    }
    const startDate = parseDateString(startsOn);
    if (!startDate) next.date = strings.form.errors.date;
    else if (subscription.planSince && startsOn <= subscription.planSince) {
      next.date = strings.changePlan.beforeCurrent;
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || amountMinor === null) return;

    setSaving(true);
    try {
      const next = {
        plan,
        amountMinor,
        currency,
        billingCount: count,
        billingUnit: unit,
        paymentMethod,
      };
      // A later date is saved as scheduled and takes over on its day; today or earlier is made now.
      if (startsOn > toDateString(new Date()))
        await schedulePlanChange(db, subscription.id, next, startsOn);
      else await changePlan(db, subscription.id, next, startsOn);
      await rememberPaymentMethod(db, paymentMethod);
      router.back();
    } finally {
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title: strings.changePlan.title,
          headerLeft: () => (
            <HeaderButton
              label={strings.form.cancel}
              onPress={() => router.back()}
              color={theme.tint}
            />
          ),
          headerRight: () => (
            <HeaderButton
              label={strings.form.save}
              onPress={save}
              color={theme.tint}
              bold
              disabled={saving}
            />
          ),
        }}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets>
        <ThemedText themeColor="textSecondary">
          {strings.changePlan.intro(subscription.name, describePlan(subscription))}
        </ThemedText>
        {scheduled && (
          <ThemedText type="small" themeColor="textSecondary">
            {strings.changePlan.editingScheduled(formatDay(scheduled.startsOn))}
          </ThemedText>
        )}

        <Field label={strings.changePlan.newPlan}>
          <Input
            value={plan}
            onChangeText={setPlan}
            placeholder={strings.form.planPlaceholder}
            accessibilityLabel={strings.changePlan.newPlan}
            autoCapitalize="words"
          />
        </Field>

        <Field label={`${strings.form.price} (${currency})`} error={errors.price}>
          <Input
            value={price}
            onChangeText={setPrice}
            accessibilityLabel={strings.form.price}
            keyboardType="decimal-pad"
          />
        </Field>

        <Field label={strings.form.currency}>
          <CurrencyPicker
            value={currency}
            onChange={setCurrency}
            favourites={favouriteCurrencies}
            inUse={currenciesInUse}
            hasRate={hasRate}
          />
        </Field>

        <Field label={strings.form.billing} error={errors.count}>
          <ChoiceChips
            options={PRESETS}
            value={preset}
            onChange={setPreset}
            label={(p) => strings.presets[p]}
          />
          {preset === 'custom' && (
            <View style={styles.customRow}>
              <ThemedText>{strings.form.every}</ThemedText>
              <Input
                value={customCount}
                onChangeText={setCustomCount}
                accessibilityLabel={strings.form.every}
                keyboardType="number-pad"
                style={styles.countInput}
              />
              <ChoiceChips
                options={BILLING_UNITS}
                value={customUnit}
                onChange={setCustomUnit}
                label={(u) => strings.units[u](Number(customCount) || 1)}
              />
            </View>
          )}
        </Field>

        <Field label={strings.form.paymentMethod}>
          <Input
            value={paymentMethod}
            onChangeText={setPaymentMethod}
            placeholder={strings.form.paymentMethodPlaceholder}
            accessibilityLabel={strings.form.paymentMethod}
          />
          <Suggestions
            options={
              paymentMethod.trim()
                ? suggest(paymentMethods, paymentMethod)
                : paymentMethods.filter((m) => m !== paymentMethod).slice(0, 8)
            }
            onPick={setPaymentMethod}
          />
        </Field>

        <Field label={strings.changePlan.startsOn} error={errors.date}>
          <DateField
            value={startsOn}
            onChange={setStartsOn}
            accessibilityLabel={strings.changePlan.startsOn}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {strings.changePlan.startsOnHint}
          </ThemedText>
        </Field>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.three,
    gap: Spacing.four,
    paddingBottom: Spacing.six,
  },
  customRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
  },
  countInput: {
    minWidth: 56,
    textAlign: 'center',
  },
});
