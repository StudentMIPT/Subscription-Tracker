import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { Field, Input } from '@/components/subscription-form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { deletePaymentMethod, savePaymentMethod } from '@/db/payment-methods';
import { moveToPaymentMethod } from '@/db/subscriptions';
import { useSubscriptions } from '@/hooks/use-subscriptions';
import { useToday } from '@/hooks/use-today';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import {
  PAYMENT_METHOD_TYPES,
  describePaymentMethod,
  expiryState,
  formatExpiry,
  knownCountries,
  parseExpiry,
  type PaymentMethod,
  type PaymentMethodInput,
} from '@/lib/payment-methods';
import { suggest } from '@/lib/subscription';

const EMPTY: PaymentMethodInput = {
  name: '',
  type: 'card',
  bank: '',
  country: '',
  last4: '',
  expires: '',
  active: true,
};

/** The saved payment methods with an editor, for the Settings tab. */
export function PaymentMethodSettings({ methods }: { methods: PaymentMethod[] }) {
  const theme = useTheme();
  const today = useToday();
  // `null` = editor closed; `undefined` id = adding a new one.
  const [editing, setEditing] = useState<{ id?: number; values: PaymentMethodInput } | null>(null);

  return (
    <View style={styles.container}>
      {methods.length === 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {strings.paymentMethods.empty}
        </ThemedText>
      )}
      {methods.map((method) => (
        <Pressable
          key={method.id}
          onPress={() => setEditing({ id: method.id, values: method })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={[styles.flex, !method.active && styles.inactive]}>
            <ThemedText>{method.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {describePaymentMethod(method, strings.paymentMethods.types[method.type])}
              {method.active ? '' : ` · ${strings.paymentMethods.inactive}`}
            </ThemedText>
            {method.active && expiryState(method, today) && (
              <ThemedText type="small" themeColor="danger">
                {expiryState(method, today) === 'expired'
                  ? strings.paymentMethods.expired
                  : strings.paymentMethods.expiresSoon}
              </ThemedText>
            )}
          </View>
          <ThemedText themeColor="textSecondary">›</ThemedText>
        </Pressable>
      ))}
      <Pressable
        onPress={() => setEditing({ values: EMPTY })}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.background },
          pressed && styles.pressed,
        ]}>
        <ThemedText style={{ color: theme.tint }}>{strings.paymentMethods.add}</ThemedText>
      </Pressable>

      {editing && (
        <PaymentMethodEditor
          id={editing.id}
          initial={editing.values}
          countries={knownCountries(methods)}
          others={methods
            .filter((m) => m.active && m.id !== editing.id && expiryState(m, today) !== 'expired')
            .map((m) => m.name)}
          onClose={() => setEditing(null)}
        />
      )}
    </View>
  );
}

function PaymentMethodEditor({
  id,
  initial,
  countries,
  others,
  onClose,
}: {
  id?: number;
  initial: PaymentMethodInput;
  countries: string[];
  /** Methods subscriptions can move to: active and not expired. */
  others: string[];
  onClose: () => void;
}) {
  const db = useSQLiteContext();
  const theme = useTheme();
  const subscriptions = useSubscriptions();
  const [values, setValues] = useState(initial);
  const [expiry, setExpiry] = useState(initial.expires ? formatExpiry(initial.expires) : '');
  const [error, setError] = useState('');
  const [moving, setMoving] = useState(false);
  const [moved, setMoved] = useState('');
  // Subscriptions still on the list that pay with this method, as saved.
  const using = (subscriptions ?? []).filter(
    (sub) => !sub.archived && sub.paymentMethod === initial.name,
  ).length;
  const set = <K extends keyof PaymentMethodInput>(key: K, value: PaymentMethodInput[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  async function save() {
    if (!values.name.trim()) return setError(strings.paymentMethods.errors.name);
    if (values.last4 && !/^\d{4}$/.test(values.last4.trim())) {
      return setError(strings.paymentMethods.errors.last4);
    }
    const expires = values.type === 'card' ? parseExpiry(expiry) : '';
    if (expires === null) return setError(strings.paymentMethods.errors.expiry);
    const ok = await savePaymentMethod(db, { ...values, expires }, id);
    if (!ok) return setError(strings.paymentMethods.errors.taken(values.name.trim()));
    onClose();
  }

  function moveTo(target: string) {
    const run = async () => {
      const count = await moveToPaymentMethod(db, initial.name, target);
      setMoving(false);
      setMoved(strings.paymentMethods.moved(count, target));
    };
    // Alert has no buttons on web, so move straight away there.
    if (Platform.OS === 'web') return run();
    Alert.alert(
      strings.paymentMethods.moveTitle(using, target),
      strings.paymentMethods.moveMessage,
      [
        { text: strings.form.cancel, style: 'cancel' },
        { text: strings.paymentMethods.move, onPress: run },
      ],
    );
  }

  function remove() {
    if (id === undefined) return;
    const run = async () => {
      await deletePaymentMethod(db, id);
      onClose();
    };
    // Alert has no buttons on web, so delete straight away there.
    if (Platform.OS === 'web') return run();
    Alert.alert(
      strings.paymentMethods.deleteTitle(initial.name),
      strings.paymentMethods.deleteMessage,
      [
        { text: strings.form.cancel, style: 'cancel' },
        { text: strings.categories.delete, style: 'destructive', onPress: run },
      ],
    );
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ThemedView style={styles.sheet}>
        <View style={styles.header}>
          <Pressable onPress={onClose} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText style={{ color: theme.tint }}>{strings.form.cancel}</ThemedText>
          </Pressable>
          <ThemedText type="smallBold">
            {id === undefined ? strings.paymentMethods.add : strings.paymentMethods.edit}
          </ThemedText>
          <Pressable onPress={save} accessibilityRole="button" hitSlop={Spacing.two}>
            <ThemedText style={[styles.bold, { color: theme.tint }]}>
              {strings.form.save}
            </ThemedText>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <Field label={strings.paymentMethods.name}>
            <Input
              value={values.name}
              onChangeText={(text) => set('name', text)}
              placeholder={strings.paymentMethods.namePlaceholder}
              accessibilityLabel={strings.paymentMethods.name}
            />
          </Field>
          <Field label={strings.paymentMethods.type}>
            <ChoiceChips
              options={PAYMENT_METHOD_TYPES}
              value={values.type}
              onChange={(type) => set('type', type)}
              label={(type) => strings.paymentMethods.types[type]}
            />
          </Field>
          <Field label={strings.paymentMethods.bank}>
            <Input
              value={values.bank}
              onChangeText={(text) => set('bank', text)}
              placeholder={strings.paymentMethods.bankPlaceholder}
              accessibilityLabel={strings.paymentMethods.bank}
            />
          </Field>
          <Field label={strings.paymentMethods.country}>
            <Input
              value={values.country}
              onChangeText={(text) => set('country', text)}
              placeholder={strings.paymentMethods.countryPlaceholder}
              accessibilityLabel={strings.paymentMethods.country}
              autoCapitalize="words"
            />
            <View style={styles.chips}>
              {(values.country ? suggest(countries, values.country) : countries).map((country) => (
                <Pressable
                  key={country}
                  onPress={() => set('country', country)}
                  accessibilityRole="button"
                  style={[styles.suggestion, { borderColor: theme.separator }]}>
                  <ThemedText type="small" style={{ color: theme.tint }}>
                    {country}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          </Field>
          {values.type === 'card' && (
            <Field label={strings.paymentMethods.last4}>
              <Input
                value={values.last4}
                onChangeText={(text) => set('last4', text)}
                placeholder="1234"
                accessibilityLabel={strings.paymentMethods.last4}
                keyboardType="number-pad"
                maxLength={4}
              />
            </Field>
          )}
          {values.type === 'card' && (
            <Field label={strings.paymentMethods.expiry}>
              <Input
                value={expiry}
                onChangeText={setExpiry}
                placeholder={strings.paymentMethods.expiryPlaceholder}
                accessibilityLabel={strings.paymentMethods.expiry}
                keyboardType="numbers-and-punctuation"
                maxLength={7}
              />
            </Field>
          )}
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <ThemedText>{strings.paymentMethods.active}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {strings.paymentMethods.activeHint}
              </ThemedText>
            </View>
            <Switch
              value={values.active}
              onValueChange={(active) => set('active', active)}
              accessibilityLabel={strings.paymentMethods.active}
            />
          </View>
          {error !== '' && (
            <ThemedText type="small" themeColor="danger">
              {error}
            </ThemedText>
          )}
          {id !== undefined && using > 0 && others.length > 0 && (
            <View style={styles.move}>
              <Pressable
                onPress={() => setMoving((open) => !open)}
                accessibilityRole="button"
                accessibilityState={{ expanded: moving }}
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.backgroundElement },
                  pressed && styles.pressed,
                ]}>
                <ThemedText style={{ color: theme.tint }}>
                  {strings.paymentMethods.moveButton(using)}
                </ThemedText>
              </Pressable>
              {moving && (
                <View style={styles.chips}>
                  {others.map((name) => (
                    <Pressable
                      key={name}
                      onPress={() => moveTo(name)}
                      accessibilityRole="button"
                      style={[styles.suggestion, { borderColor: theme.separator }]}>
                      <ThemedText type="small" style={{ color: theme.tint }}>
                        {name}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}
          {moved !== '' && (
            <ThemedText type="small" accessibilityLiveRegion="polite">
              {moved}
            </ThemedText>
          )}
          {id !== undefined && (
            <Pressable
              onPress={remove}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                { backgroundColor: theme.backgroundElement },
                pressed && styles.pressed,
              ]}>
              <ThemedText themeColor="danger">{strings.paymentMethods.delete}</ThemedText>
            </Pressable>
          )}
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  inactive: {
    opacity: 0.5,
  },
  button: {
    alignItems: 'center',
    paddingVertical: Spacing.two + Spacing.one,
    borderRadius: Spacing.two + Spacing.one,
  },
  pressed: {
    opacity: 0.5,
  },
  sheet: {
    flex: 1,
    paddingTop: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  bold: {
    fontWeight: 700,
  },
  form: {
    padding: Spacing.three,
    gap: Spacing.four,
    paddingBottom: Spacing.six,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  suggestion: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.two + Spacing.one,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  move: {
    gap: Spacing.two,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
});
