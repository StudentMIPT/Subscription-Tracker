import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { DateField } from '@/components/date-field';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { deletePayment, logPayment } from '@/db/payments';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { formatDay } from '@/lib/history';
import type { Payment } from '@/lib/payments';
import { formatMoney, parseAmount, toDateString, type Subscription } from '@/lib/subscription';

/** How many recent bills the list and bars show. */
const SHOWN_BILLS = 12;

/** Bills logged for a variable-amount subscription: a form to add one and the latest as bars. */
export function PaymentLog({
  subscription,
  payments,
}: {
  subscription: Subscription;
  payments: Payment[];
}) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(toDateString(new Date()));
  const [error, setError] = useState('');

  const shown = payments.slice(0, SHOWN_BILLS);
  const largest = Math.max(1, ...shown.map((p) => p.amountMinor));

  async function save() {
    const amountMinor = parseAmount(amount);
    if (amountMinor === null || amountMinor <= 0) {
      setError(strings.payments.amountError);
      return;
    }
    await logPayment(db, subscription.id, {
      paidOn,
      amountMinor,
      currency: subscription.currency,
    });
    setAdding(false);
    setAmount('');
    setError('');
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {strings.payments.title}
      </ThemedText>
      <ThemedText>
        {strings.payments.estimate(formatMoney(subscription.amountMinor, subscription.currency))}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {strings.payments.hint}
      </ThemedText>

      {adding ? (
        <View style={styles.form}>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder={`${strings.payments.amount} (${subscription.currency})`}
            placeholderTextColor={theme.textSecondary}
            keyboardType="decimal-pad"
            accessibilityLabel={strings.payments.amount}
            autoFocus
            style={[styles.input, { color: theme.text, backgroundColor: theme.background }]}
          />
          <ThemedText type="small">{strings.payments.date}</ThemedText>
          <DateField
            value={paidOn}
            onChange={setPaidOn}
            accessibilityLabel={strings.payments.date}
          />
          {error !== '' && (
            <ThemedText type="small" themeColor="danger">
              {error}
            </ThemedText>
          )}
          <View style={styles.buttons}>
            <TextButton label={strings.payments.cancel} onPress={() => setAdding(false)} />
            <TextButton label={strings.payments.save} onPress={save} />
          </View>
        </View>
      ) : (
        <TextButton label={strings.payments.log} onPress={() => setAdding(true)} />
      )}

      {shown.length === 0 ? (
        <ThemedText type="small" themeColor="textSecondary">
          {strings.payments.empty}
        </ThemedText>
      ) : (
        shown.map((payment) => (
          <View key={payment.id} style={styles.bill}>
            <ThemedText type="small" style={styles.date}>
              {formatDay(payment.paidOn)}
            </ThemedText>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.bar,
                  {
                    backgroundColor: theme.tint,
                    width: `${Math.round((payment.amountMinor / largest) * 100)}%`,
                  },
                ]}
              />
            </View>
            <ThemedText type="small">
              {formatMoney(payment.amountMinor, payment.currency)}
            </ThemedText>
            <Pressable
              onPress={() => deletePayment(db, payment)}
              accessibilityRole="button"
              accessibilityLabel={`${strings.payments.delete} ${formatDay(payment.paidOn)}`}
              hitSlop={8}>
              <ThemedText type="small" themeColor="danger">
                ✕
              </ThemedText>
            </Pressable>
          </View>
        ))
      )}
    </View>
  );
}

function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: theme.background },
        pressed && styles.pressed,
      ]}>
      <ThemedText style={{ color: theme.tint }}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  form: {
    gap: Spacing.two,
  },
  input: {
    fontSize: 16,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
  bill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  date: {
    width: 96,
  },
  barTrack: {
    flex: 1,
    height: 8,
  },
  bar: {
    height: 8,
    borderRadius: 4,
  },
});
