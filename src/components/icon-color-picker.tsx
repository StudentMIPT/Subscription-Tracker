import { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { ChoiceChips } from '@/components/choice-chips';
import { SubscriptionIcon } from '@/components/subscription-icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { strings } from '@/i18n/en';
import { hexToHsl, hslToHex } from '@/lib/color';
import { formatIcon, ICON_COLORS, iconColors, LETTER_COLORS } from '@/lib/subscription';

type Target = 'background' | 'letter';

/** Segments drawn per strip; enough to look like a smooth gradient without a gradient library. */
const SEGMENTS = 36;

/**
 * The icon preview with a Customize button. Opening it shows colour circles and two strips, one
 * for the hue and one for how light or dark it is, for the background or the letter.
 */
export function IconColorPicker({
  name,
  icon,
  onChange,
}: {
  name: string;
  icon: string;
  onChange: (icon: string) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<Target>('background');
  const colors = iconColors(name, icon);
  const value = colors[target];
  const hsl = hexToHsl(value);
  const set = (color: string) => onChange(formatIcon({ ...colors, [target]: color }));
  // Greys have no hue of their own; picking a hue from one gives it full colour.
  const saturation = hsl.s < 0.15 ? 0.75 : hsl.s;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <SubscriptionIcon name={name} icon={icon} size={48} />
        <Link
          label={open ? strings.form.iconDone : strings.form.iconCustomize}
          onPress={() => setOpen(!open)}
        />
        {icon !== '' && <Link label={strings.form.iconAutomatic} onPress={() => onChange('')} />}
      </View>
      {open && (
        <>
          <ChoiceChips
            options={['background', 'letter'] as const}
            value={target}
            onChange={setTarget}
            label={(t) =>
              t === 'background' ? strings.form.iconBackground : strings.form.iconLetter
            }
          />
          <View style={styles.swatches}>
            {(target === 'background' ? ICON_COLORS : LETTER_COLORS).map((color) => {
              const selected = color.toLowerCase() === value.toLowerCase();
              return (
                <Pressable
                  key={color}
                  onPress={() => set(color)}
                  hitSlop={Spacing.one}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={color}
                  style={[
                    styles.swatchRing,
                    { borderColor: selected ? theme.tint : 'transparent' },
                  ]}>
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: color, borderColor: theme.separator },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
          <Strip
            label={strings.form.iconHue}
            position={hsl.h / 360}
            colorAt={(t) => hslToHex({ h: t * 359, s: saturation, l: 0.5 })}
            onPick={(t) =>
              set(hslToHex({ h: t * 359, s: saturation, l: hsl.s < 0.15 ? 0.5 : hsl.l }))
            }
          />
          <Strip
            label={strings.form.iconShade}
            position={(hsl.l - 0.05) / 0.9}
            colorAt={(t) => hslToHex({ h: hsl.h, s: hsl.s, l: 0.05 + t * 0.9 })}
            onPick={(t) => set(hslToHex({ h: hsl.h, s: hsl.s, l: 0.05 + t * 0.9 }))}
          />
        </>
      )}
    </View>
  );
}

/** A horizontal colour strip you tap or drag along; `position` and picks run from 0 to 1. */
function Strip({
  label,
  position,
  colorAt,
  onPick,
}: {
  label: string;
  position: number;
  colorAt: (t: number) => string;
  onPick: (t: number) => void;
}) {
  const theme = useTheme();
  const width = useRef(1);
  const pickAt = (event: GestureResponderEvent) =>
    onPick(Math.min(1, Math.max(0, event.nativeEvent.locationX / width.current)));

  return (
    <View style={styles.stripBlock}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <View
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        // Keep the drag when the finger wanders vertically, instead of scrolling the form.
        onResponderTerminationRequest={() => false}
        onResponderGrant={pickAt}
        onResponderMove={pickAt}
        onLayout={(e: LayoutChangeEvent) => {
          width.current = e.nativeEvent.layout.width;
        }}
        accessibilityLabel={label}
        accessibilityRole="adjustable"
        style={styles.strip}>
        <View pointerEvents="none" style={styles.segments}>
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <View
              key={i}
              style={[styles.segment, { backgroundColor: colorAt(i / (SEGMENTS - 1)) }]}
            />
          ))}
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.marker,
            { left: `${Math.min(1, Math.max(0, position)) * 100}%`, borderColor: theme.text },
          ]}
        />
      </View>
    </View>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={Spacing.two}>
      {({ pressed }) => (
        <ThemedText style={[{ color: theme.tint }, pressed && styles.pressed]}>{label}</ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  swatchRing: {
    padding: 2,
    borderRadius: 999,
    borderWidth: 2,
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  stripBlock: {
    gap: Spacing.one,
  },
  strip: {
    height: 32,
    justifyContent: 'center',
  },
  segments: {
    flexDirection: 'row',
    height: 24,
    borderRadius: 12,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
  },
  marker: {
    position: 'absolute',
    top: 0,
    width: 12,
    height: 32,
    marginLeft: -6,
    borderRadius: 6,
    borderWidth: 3,
  },
  pressed: {
    opacity: 0.5,
  },
});
