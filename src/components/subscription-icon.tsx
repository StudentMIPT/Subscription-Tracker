import { StyleSheet, Text, View } from 'react-native';

import { iconColors, iconLetter } from '@/lib/subscription';

/** The first letter of the name, in the chosen colours or automatic ones picked from the name. */
export function SubscriptionIcon({
  name,
  icon,
  size = 40,
}: {
  name: string;
  icon: string;
  size?: number;
}) {
  const { background, letter } = iconColors(name, icon);
  return (
    <View
      style={[
        styles.box,
        { width: size, height: size, borderRadius: size / 4, backgroundColor: background },
      ]}>
      <Text
        style={[styles.letter, { color: letter, fontSize: size * 0.45, lineHeight: size * 0.6 }]}>
        {iconLetter(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: {
    fontWeight: 700,
  },
});
