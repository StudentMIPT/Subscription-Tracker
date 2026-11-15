import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SelectFieldProps<T extends string> = {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  optionLabel: (option: T) => string;
};

/**
 * "Label            Value ▾" on one line. Tapping it opens a short list to pick from, so a choice
 * with many options takes one row instead of a block of chips.
 */
export function SelectField<T extends string>({
  label,
  options,
  value,
  onChange,
  optionLabel,
}: SelectFieldProps<T>) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${optionLabel(value)}`}
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {label}
        </ThemedText>
        <ThemedText type="small" style={{ color: theme.tint }}>
          {optionLabel(value)} ▾
        </ThemedText>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={styles.backdrop}
          onPress={() => setOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close">
          <View style={[styles.menu, { backgroundColor: theme.background }]}>
            <ThemedText type="smallBold" themeColor="textSecondary" style={styles.menuTitle}>
              {label}
            </ThemedText>
            {options.map((option, i) => {
              const selected = option === value;
              return (
                <Pressable
                  key={option}
                  onPress={() => {
                    onChange(option);
                    setOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.option,
                    i > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderColor: theme.separator,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText style={styles.flex}>{optionLabel(option)}</ThemedText>
                  <ThemedText style={{ color: theme.tint }}>{selected ? '✓' : ''}</ThemedText>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.one,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  menu: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
  },
  menuTitle: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
  },
});
