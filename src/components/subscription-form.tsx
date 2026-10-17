import { Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { CurrencyPicker } from '@/components/currency-picker';
import { DateField } from '@/components/date-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BASE_CURRENCY } from '@/constants/currency';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import {
  BILLING_PRESETS,
  BILLING_UNITS,
  STATUSES,
  formatAmountInput,
  parseAmount,
  parseDateString,
  presetFor,
  type BillingPreset,
  type BillingUnit,
  type SubscriptionInput,
  type SubscriptionStatus,
} from '@/lib/subscription';

const PRESETS: BillingPreset[] = ['weekly', 'monthly', 'quarterly', 'yearly', 'custom'];

type FormErrors = Partial<Record<'name' | 'price' | 'count' | 'date', string>>;

type FormValues = {
  name: string;
  price: string;
  currency: string;
  preset: BillingPreset;
  customCount: string;
  customUnit: BillingUnit;
  nextChargeDate: string;
  category: string;
  status: SubscriptionStatus;
  paymentMethod: string;
  notes: string;
};

export function initialFormValues(
  input: SubscriptionInput | null,
  defaults: { nextChargeDate: string; category: string; currency?: string },
): FormValues {
  if (!input) {
    return {
      name: '',
      price: '',
      currency: defaults.currency ?? BASE_CURRENCY,
      preset: 'monthly',
      customCount: '1',
      customUnit: 'month',
      nextChargeDate: defaults.nextChargeDate,
      category: defaults.category,
      status: 'active',
      paymentMethod: '',
      notes: '',
    };
  }
  return {
    name: input.name,
    price: formatAmountInput(input.amountMinor),
    currency: input.currency,
    preset: presetFor(input.billingCount, input.billingUnit),
    customCount: String(input.billingCount),
    customUnit: input.billingUnit,
    nextChargeDate: input.nextChargeDate,
    category: input.category,
    status: input.status,
    paymentMethod: input.paymentMethod,
    notes: input.notes,
  };
}

/** Turns form text into a validated input, or returns the errors to show. */
export function validateForm(
  values: FormValues,
): { input: SubscriptionInput } | { errors: FormErrors } {
  const errors: FormErrors = {};
  const name = values.name.trim();
  if (!name) errors.name = strings.form.errors.name;

  const amountMinor = parseAmount(values.price);
  if (amountMinor === null || amountMinor <= 0) errors.price = strings.form.errors.price;

  let billingCount: number;
  let billingUnit: BillingUnit;
  if (values.preset === 'custom') {
    billingCount = Number(values.customCount);
    billingUnit = values.customUnit;
    if (!/^\d+$/.test(values.customCount.trim()) || billingCount < 1 || billingCount > 999) {
      errors.count = strings.form.errors.count;
    }
  } else {
    ({ count: billingCount, unit: billingUnit } = BILLING_PRESETS[values.preset]);
  }

  if (!parseDateString(values.nextChargeDate)) errors.date = strings.form.errors.date;

  if (Object.keys(errors).length > 0 || amountMinor === null) return { errors };

  return {
    input: {
      name,
      amountMinor,
      currency: values.currency,
      billingCount,
      billingUnit,
      nextChargeDate: values.nextChargeDate,
      category: values.category,
      paymentMethod: values.paymentMethod,
      status: values.status,
      notes: values.notes,
    },
  };
}

type SubscriptionFormProps = {
  title: string;
  initialValues: FormValues;
  categories: string[];
  onSubmit: (input: SubscriptionInput) => Promise<void>;
  onCancel: () => void;
  /** Listed first in the currency picker, in this order. */
  favouriteCurrencies?: readonly string[];
  /** Currencies other subscriptions use, listed after the favourites. */
  currenciesInUse?: readonly string[];
  /** Whether totals can convert a currency; the picker flags the ones they can't. */
  hasRate?: (currency: string) => boolean;
  /** Extra actions under the form, such as archive and delete. */
  footer?: ReactNode;
};

export function SubscriptionForm({
  title,
  initialValues,
  categories,
  onSubmit,
  onCancel,
  favouriteCurrencies,
  currenciesInUse,
  hasRate,
  footer,
}: SubscriptionFormProps) {
  const theme = useTheme();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  // Keep a category that was removed from the list selectable when editing.
  const categoryOptions = categories.includes(values.category)
    ? categories
    : [...categories, values.category];

  async function save() {
    const result = validateForm(values);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(result.input);
    } finally {
      setSaving(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen
        options={{
          title,
          headerLeft: () => (
            <HeaderButton label={strings.form.cancel} onPress={onCancel} color={theme.tint} />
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
        <Field label={strings.form.name} error={errors.name}>
          <Input
            value={values.name}
            onChangeText={(text) => set('name', text)}
            placeholder={strings.form.namePlaceholder}
            accessibilityLabel={strings.form.name}
            autoCapitalize="words"
            returnKeyType="next"
          />
        </Field>

        <Field label={`${strings.form.price} (${values.currency})`} error={errors.price}>
          <Input
            value={values.price}
            onChangeText={(text) => set('price', text)}
            placeholder="9.99"
            accessibilityLabel={strings.form.price}
            keyboardType="decimal-pad"
          />
        </Field>

        <Field label={strings.form.currency}>
          <CurrencyPicker
            value={values.currency}
            onChange={(currency) => set('currency', currency)}
            favourites={favouriteCurrencies}
            inUse={currenciesInUse}
            hasRate={hasRate}
          />
        </Field>

        <Field label={strings.form.billing} error={errors.count}>
          <ChoiceChips
            options={PRESETS}
            value={values.preset}
            onChange={(preset) => set('preset', preset)}
            label={(preset) => strings.presets[preset]}
          />
          {values.preset === 'custom' && (
            <View style={styles.customRow}>
              <ThemedText>{strings.form.every}</ThemedText>
              <Input
                value={values.customCount}
                onChangeText={(text) => set('customCount', text)}
                accessibilityLabel={strings.form.every}
                keyboardType="number-pad"
                style={styles.countInput}
              />
              <ChoiceChips
                options={BILLING_UNITS}
                value={values.customUnit}
                onChange={(unit) => set('customUnit', unit)}
                label={(unit) => strings.units[unit](Number(values.customCount) || 1)}
              />
            </View>
          )}
        </Field>

        <Field label={strings.form.nextCharge} error={errors.date}>
          <DateField
            value={values.nextChargeDate}
            onChange={(date) => set('nextChargeDate', date)}
            accessibilityLabel={strings.form.nextCharge}
          />
        </Field>

        <Field label={strings.form.category}>
          <ChoiceChips
            options={categoryOptions}
            value={values.category}
            onChange={(category) => set('category', category)}
          />
        </Field>

        <Field label={strings.form.status}>
          <ChoiceChips
            options={STATUSES}
            value={values.status}
            onChange={(status) => set('status', status)}
            label={(status) => strings.statuses[status]}
          />
        </Field>

        <Field label={strings.form.paymentMethod}>
          <Input
            value={values.paymentMethod}
            onChangeText={(text) => set('paymentMethod', text)}
            placeholder={strings.form.paymentMethodPlaceholder}
            accessibilityLabel={strings.form.paymentMethod}
          />
        </Field>

        <Field label={strings.form.notes}>
          <Input
            value={values.notes}
            onChangeText={(text) => set('notes', text)}
            placeholder={strings.form.notesPlaceholder}
            accessibilityLabel={strings.form.notes}
            multiline
            style={styles.notes}
          />
        </Field>

        {footer}
      </ScrollView>
    </ThemedView>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <View style={styles.stackedField}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {label}
        </ThemedText>
        {children}
      </View>
      {error && (
        <ThemedText type="small" themeColor="danger">
          {error}
        </ThemedText>
      )}
    </View>
  );
}

function Input({ style, ...props }: TextInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }, style]}
    />
  );
}

function HeaderButton({
  label,
  onPress,
  color,
  bold,
  disabled,
}: {
  label: string;
  onPress: () => void;
  color: string;
  bold?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      hitSlop={Spacing.two}
      style={({ pressed }) => [styles.headerButton, (pressed || disabled) && styles.pressed]}>
      <ThemedText style={[{ color }, bold && styles.bold]}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  field: {
    gap: Spacing.one,
  },
  stackedField: {
    gap: Spacing.two,
  },
  input: {
    fontSize: 16,
    paddingVertical: Spacing.two + Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two + Spacing.one,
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
  notes: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  headerButton: {
    paddingHorizontal: Spacing.two,
  },
  bold: {
    fontWeight: 700,
  },
  pressed: {
    opacity: 0.5,
  },
});
