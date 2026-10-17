import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { iconColor, iconLetter } from '@/lib/subscription';

/** The subscription's emoji, or the first letter of its name on a color picked from the name. */
export function SubscriptionIcon({
  name,
  icon,
  size = 40,
}: {
  name: string;
  icon: string;
  size?: number;
}) {
  const theme = useTheme();
  const box = { width: size, height: size, borderRadius: size / 4 };
  if (icon) {
    return (
      <View style={[styles.box, box, { backgroundColor: theme.background }]}>
        <ThemedText style={{ fontSize: size * 0.55, lineHeight: size * 0.7 }}>{icon}</ThemedText>
      </View>
    );
  }
  return (
    <View style={[styles.box, box, { backgroundColor: iconColor(name) }]}>
      <ThemedText style={[styles.letter, { fontSize: size * 0.45, lineHeight: size * 0.6 }]}>
        {iconLetter(name)}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    color: '#ffffff',
    fontWeight: 700,
  },
});
