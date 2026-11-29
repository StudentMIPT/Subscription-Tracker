import { Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { IconColorPicker } from '@/components/icon-color-picker';
import { CurrencyPicker } from '@/components/currency-picker';
import { DateField } from '@/components/date-field';
import { DaysInput } from '@/components/days-input';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BASE_CURRENCY } from '@/constants/currency';
import { KNOWN_SERVICES } from '@/constants/known-services';
import { PLAN_PRICES_AS_OF } from '@/constants/plan-prices';
import type { CategoryNode } from '@/db/categories';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { formatDay } from '@/lib/history';
import { planPricesFor, type PriceLocation } from '@/lib/plan-prices';
import { REMINDER_OFF, type ReminderStyle } from '@/lib/reminders';
import {
  BILLING_PRESETS,
  BILLING_UNITS,
  STATUSES,
  formatAmountInput,
  lastChargeOnOrBefore,
  parseAmount,
  parseDateString,
  presetFor,
  stopsPaying,
  suggest,
  toDateString,
  upcomingChargeDate,
  type BillingPreset,
  type BillingUnit,
  type SubscriptionInput,
  type SubscriptionStatus,
} from '@/lib/subscription';

const PRESETS: BillingPreset[] = ['weekly', 'monthly', 'quarterly', 'yearly', 'custom'];

/** The Reminder chips: follow Settings, off, or a custom number of days before. */
const REMINDER_CHOICES = ['default', 'off', 'custom'];
/** Notifications show a few lines, so the note is kept short. */
const REMINDER_NOTE_MAX = 120;
/** How a reminder comes: as in Settings, once, or again until Done. */
const REMINDER_STYLE_CHOICES = ['default', 'once', 'untilDone'] as const;
/** Days a custom reminder starts at. */
const CUSTOM_REMINDER_DAYS = 3;

function reminderChoice(days: number | null): string {
  if (days === null) return 'default';
  if (days === REMINDER_OFF) return 'off';
  return 'custom';
}

function reminderDaysFor(choice: string): number | null {
  if (choice === 'default') return null;
  if (choice === 'off') return REMINDER_OFF;
  return CUSTOM_REMINDER_DAYS;
}

type FormErrors = Partial<Record<'name' | 'price' | 'count' | 'date' | 'startDate', string>>;

type FormValues = {
  name: string;
  icon: string;
  plan: string;
  price: string;
  currency: string;
  preset: BillingPreset;
  customCount: string;
  customUnit: BillingUnit;
  /**
   * The date billing periods are counted from. Hidden: it follows the start date, except on a
   * trial (when the first payment is due) or after a plan change (when the new plan began).
   */
  nextChargeDate: string;
  /** When you first paid; the schedule is counted from here. */
  startDate: string;
  category: string;
  /** Empty for none. */
  subcategory: string;
  status: SubscriptionStatus;
  /** When a pause or cancel takes effect; only used for those statuses. */
  statusSince: string;
  paymentMethod: string;
  notes: string;
  /** `null` follows Settings; `REMINDER_OFF` turns reminders off. */
  reminderDays: number | null;
  /** `null` follows Settings. */
  reminderStyle: ReminderStyle | null;
  reminderNote: string;
  /** The amount differs every bill; the price is then the usual amount. */
  variableAmount: boolean;
};

export function initialFormValues(
  input: SubscriptionInput | null,
  defaults: { nextChargeDate: string; category: string; currency?: string },
): FormValues {
  if (!input) {
    return {
      name: '',
      icon: '',
      plan: '',
      price: '',
      currency: defaults.currency ?? BASE_CURRENCY,
      preset: 'monthly',
      customCount: '1',
      customUnit: 'month',
      nextChargeDate: defaults.nextChargeDate,
      startDate: defaults.nextChargeDate,
      category: defaults.category,
      subcategory: '',
      status: 'active',
      statusSince: '',
      paymentMethod: '',
      notes: '',
      reminderDays: null,
      reminderStyle: null,
      reminderNote: '',
      variableAmount: false,
    };
  }
  return {
    name: input.name,
    icon: input.icon,
    plan: input.plan,
    price: formatAmountInput(input.amountMinor),
    currency: input.currency,
    preset: presetFor(input.billingCount, input.billingUnit),
    customCount: String(input.billingCount),
    customUnit: input.billingUnit,
    nextChargeDate: input.nextChargeDate,
    // Older subscriptions have no start date: start from the last charge on their schedule.
    startDate: input.startDate || lastChargeOnOrBefore(input, new Date()),
    category: input.category,
    subcategory: input.subcategory,
    status: input.status,
    statusSince: input.statusSince,
    paymentMethod: input.paymentMethod,
    notes: input.notes,
    reminderDays: input.reminderDays,
    reminderStyle: input.reminderStyle,
    reminderNote: input.reminderNote,
    variableAmount: input.variableAmount,
  };
}

/** Turns form text into a validated input, or returns the errors to show. */
/**
 * Which stored date the billing schedule counts from. A trial counts from its first payment.
 * Otherwise it follows the start date, but only when the start date was set or changed here, so
 * an edit doesn't undo the date a plan change set.
 */
function scheduleAnchor(values: FormValues, initial?: FormValues): string {
  if (values.status === 'trial') return values.nextChargeDate;
  if (!initial || values.startDate !== initial.startDate) return values.startDate;
  return values.nextChargeDate;
}

/** `initial` is what the form opened with; leave it out for a new subscription. */
export function validateForm(
  values: FormValues,
  initial?: FormValues,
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

  if (!parseDateString(values.startDate)) errors.startDate = strings.form.errors.date;
  if (values.status === 'trial' && !parseDateString(values.nextChargeDate)) {
    errors.date = strings.form.errors.date;
  }

  if (Object.keys(errors).length > 0 || amountMinor === null) return { errors };

  return {
    input: {
      name,
      icon: values.icon,
      plan: values.plan,
      amountMinor,
      currency: values.currency,
      billingCount,
      billingUnit,
      nextChargeDate: scheduleAnchor(values, initial),
      startDate: values.startDate,
      category: values.category,
      subcategory: values.subcategory,
      paymentMethod: values.paymentMethod,
      status: values.status,
      statusSince: stopsPaying(values.status) ? values.statusSince : '',
      notes: values.notes,
      reminderDays: values.reminderDays,
      reminderStyle: values.reminderStyle,
      reminderNote: values.reminderNote,
      variableAmount: values.variableAmount,
    },
  };
}

type SubscriptionFormProps = {
  title: string;
  initialValues: FormValues;
  categories: CategoryNode[];
  onSubmit: (input: SubscriptionInput) => Promise<void>;
  onCancel: () => void;
  /** Listed first in the currency picker, in this order. */
  favouriteCurrencies?: readonly string[];
  /** Currencies other subscriptions use, listed after the favourites. */
  currenciesInUse?: readonly string[];
  /** Whether totals can convert a currency; the picker flags the ones they can't. */
  hasRate?: (currency: string) => boolean;
  /** Payment methods of other active subscriptions, offered as one-tap suggestions. */
  paymentMethods?: readonly string[];
  /** Where suggested plan prices are for. */
  priceLocation?: PriceLocation;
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
  paymentMethods = [],
  priceLocation = { country: null, currency: BASE_CURRENCY },
  footer,
}: SubscriptionFormProps) {
  const theme = useTheme();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  // Keep a category that was removed from the list selectable when editing.
  const categoryNames = categories.map((c) => c.name);
  const categoryOptions = categoryNames.includes(values.category)
    ? categoryNames
    : [...categoryNames, values.category];
  // Same for a subcategory; '' stands for none.
  const subcategories = categories.find((c) => c.name === values.category)?.subcategories ?? [];
  const subcategoryOptions = [
    '',
    ...subcategories,
    ...(values.subcategory && !subcategories.includes(values.subcategory)
      ? [values.subcategory]
      : []),
  ];

  const serviceSuggestions = suggest(
    KNOWN_SERVICES.map((service) => service.name),
    values.name,
  );
  const pickService = (name: string) => {
    const service = KNOWN_SERVICES.find((s) => s.name === name);
    const group = service && categories.find((c) => c.name === service.category);
    setValues((current) => ({
      ...current,
      name,
      ...(group && {
        category: group.name,
        subcategory: group.subcategories.includes(service.subcategory) ? service.subcategory : '',
      }),
    }));
  };
  // Labels like "Premium · 13.99 USD/month", mapped back to the plan they stand for.
  const planPrices = new Map(
    planPricesFor(values.name, priceLocation).map((p) => [
      strings.form.planPrice(p.plan, p.price, p.currency, p.billing),
      p,
    ]),
  );
  const pickPlan = (label: string) => {
    const picked = planPrices.get(label);
    if (!picked) return;
    setValues((current) => ({
      ...current,
      plan: picked.plan,
      price: picked.price,
      currency: picked.currency,
      preset: picked.billing === 'year' ? 'yearly' : 'monthly',
    }));
  };
  const paymentSuggestions = values.paymentMethod.trim()
    ? suggest(paymentMethods, values.paymentMethod)
    : paymentMethods.slice(0, 8);

  // The next charge on the schedule as it stands, shown under the billing period.
  const billing =
    values.preset === 'custom'
      ? { count: Number(values.customCount), unit: values.customUnit }
      : BILLING_PRESETS[values.preset];
  const nextCharge =
    Number.isInteger(billing.count) && billing.count >= 1
      ? upcomingChargeDate(
          {
            nextChargeDate: scheduleAnchor(values, initialValues),
            billingCount: billing.count,
            billingUnit: billing.unit,
          },
          new Date(),
        )
      : null;

  async function save() {
    const result = validateForm(values, initialValues);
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
          <Suggestions options={serviceSuggestions} onPick={pickService} />
        </Field>

        <Field label={strings.form.icon}>
          <IconColorPicker
            name={values.name}
            icon={values.icon}
            onChange={(icon) => set('icon', icon)}
          />
        </Field>

        <Field label={strings.form.plan}>
          <Input
            value={values.plan}
            onChangeText={(text) => set('plan', text)}
            placeholder={strings.form.planPlaceholder}
            accessibilityLabel={strings.form.plan}
            autoCapitalize="words"
          />
          {planPrices.size > 0 && (
            <>
              <Suggestions options={[...planPrices.keys()]} onPick={pickPlan} />
              <ThemedText type="small" themeColor="textSecondary">
                {strings.form.planPricesHint(PLAN_PRICES_AS_OF)}
              </ThemedText>
            </>
          )}
        </Field>

        <Field
          label={`${values.variableAmount ? strings.form.usualAmount : strings.form.price} (${values.currency})`}
          error={errors.price}>
          <Input
            value={values.price}
            onChangeText={(text) => set('price', text)}
            placeholder="9.99"
            accessibilityLabel={strings.form.price}
            keyboardType="decimal-pad"
          />
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <ThemedText>{strings.form.variableAmount}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {strings.form.variableAmountHint}
              </ThemedText>
            </View>
            <Switch
              value={values.variableAmount}
              onValueChange={(variableAmount) => set('variableAmount', variableAmount)}
              accessibilityLabel={strings.form.variableAmount}
            />
          </View>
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

        <Field label={strings.form.startDate} error={errors.startDate}>
          <DateField
            value={values.startDate}
            onChange={(date) => set('startDate', date)}
            accessibilityLabel={strings.form.startDate}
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
          {nextCharge && values.status !== 'trial' && (
            <ThemedText type="small" themeColor="textSecondary">
              {strings.form.nextChargeOn(formatDay(toDateString(nextCharge)))}
            </ThemedText>
          )}
        </Field>

        <Field label={strings.form.status}>
          <ChoiceChips
            options={STATUSES}
            value={values.status}
            onChange={(status) =>
              setValues((current) => ({
                ...current,
                status,
                // Pausing or cancelling asks from when; default to today.
                statusSince:
                  stopsPaying(status) && !current.statusSince
                    ? toDateString(new Date())
                    : current.statusSince,
              }))
            }
            label={(status) => strings.statuses[status]}
          />
          {stopsPaying(values.status) && (
            <View style={styles.stackedField}>
              <ThemedText type="small" themeColor="textSecondary">
                {strings.form.statusSince(strings.statuses[values.status])}
              </ThemedText>
              <DateField
                value={values.statusSince || toDateString(new Date())}
                onChange={(date) => set('statusSince', date)}
                accessibilityLabel={strings.form.statusSince(strings.statuses[values.status])}
              />
            </View>
          )}
        </Field>

        {values.status === 'trial' && (
          <Field label={strings.form.firstPayment} error={errors.date}>
            <DateField
              value={values.nextChargeDate}
              onChange={(date) => set('nextChargeDate', date)}
              accessibilityLabel={strings.form.firstPayment}
            />
          </Field>
        )}

        <Field label={strings.form.category}>
          <ChoiceChips
            options={categoryOptions}
            value={values.category}
            onChange={(category) =>
              setValues((current) => ({
                ...current,
                category,
                subcategory: category === current.category ? current.subcategory : '',
              }))
            }
          />
        </Field>

        {subcategoryOptions.length > 1 && (
          <Field label={strings.form.subcategory}>
            <ChoiceChips
              options={subcategoryOptions}
              value={values.subcategory}
              onChange={(subcategory) => set('subcategory', subcategory)}
              label={(option) => option || strings.form.noSubcategory}
            />
          </Field>
        )}

        <Field label={strings.form.paymentMethod}>
          <Input
            value={values.paymentMethod}
            onChangeText={(text) => set('paymentMethod', text)}
            placeholder={strings.form.paymentMethodPlaceholder}
            accessibilityLabel={strings.form.paymentMethod}
          />
          <Suggestions
            options={paymentSuggestions}
            onPick={(method) => set('paymentMethod', method)}
          />
        </Field>

        <Field label={strings.form.reminder}>
          <ChoiceChips
            options={REMINDER_CHOICES}
            value={reminderChoice(values.reminderDays)}
            onChange={(choice) => {
              if (choice !== reminderChoice(values.reminderDays))
                set('reminderDays', reminderDaysFor(choice));
            }}
            label={(choice) =>
              choice === 'default'
                ? strings.form.reminderDefault
                : choice === 'off'
                  ? strings.form.reminderOff
                  : strings.form.reminderCustom
            }
          />
          {values.reminderDays !== null && values.reminderDays !== REMINDER_OFF && (
            <DaysInput
              value={values.reminderDays}
              onChange={(days) => set('reminderDays', days)}
              accessibilityLabel={strings.form.reminder}
            />
          )}
          {values.reminderDays !== REMINDER_OFF && (
            <ChoiceChips
              options={REMINDER_STYLE_CHOICES}
              value={values.reminderStyle ?? 'default'}
              onChange={(choice) => set('reminderStyle', choice === 'default' ? null : choice)}
              label={(choice) =>
                choice === 'default'
                  ? strings.form.reminderStyleDefault
                  : strings.reminders.styles[choice]
              }
            />
          )}
          {values.reminderDays !== REMINDER_OFF && (
            <Input
              value={values.reminderNote}
              onChangeText={(text) => set('reminderNote', text)}
              placeholder={strings.form.reminderNotePlaceholder}
              accessibilityLabel={strings.form.reminderNote}
              maxLength={REMINDER_NOTE_MAX}
              multiline
            />
          )}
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

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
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

/** One-tap pills under a text field; renders nothing when there is nothing to suggest. */
export function Suggestions({
  options,
  onPick,
}: {
  options: readonly string[];
  onPick: (option: string) => void;
}) {
  const theme = useTheme();
  if (options.length === 0) return null;
  return (
    <View style={styles.suggestions}>
      {options.map((option) => (
        <Pressable
          key={option}
          onPress={() => onPick(option)}
          hitSlop={Spacing.one}
          accessibilityRole="button"
          accessibilityLabel={strings.form.useSuggestion(option)}
          style={({ pressed }) => [
            styles.suggestion,
            { borderColor: theme.separator },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="small" style={{ color: theme.tint }}>
            {option}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function Input({ style, ...props }: TextInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }, style]}
    />
  );
}

export function HeaderButton({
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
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
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  suggestion: {
    minHeight: 36,
    justifyContent: 'center',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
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
