import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ChoiceChipsProps<T extends string> = {
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  label?: (option: T) => string;
};

/** A wrapping row of single-select pills. */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  label = (option) => option,
}: ChoiceChipsProps<T>) {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(option)}
            style={({ pressed }) => [
              styles.chip,
              { backgroundColor: selected ? theme.tint : theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="small" style={{ color: selected ? theme.onTint : theme.text }}>
              {label(option)}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingVertical: Spacing.two - Spacing.half,
    paddingHorizontal: Spacing.three - Spacing.one,
    borderRadius: 999,
  },
  pressed: {
    opacity: 0.7,
  },
});
