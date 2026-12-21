import React, { useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, radii, shadows } from '../../theme/tokens';

export type IconButtonVariant =
  | 'surface'
  | 'plain'
  | 'soft'
  | 'ghostLight'
  | 'dark';

export interface IconButtonProps {
  icon: ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  size?: number;
  radius?: number;
  disabled?: boolean;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const backgrounds: Record<IconButtonVariant, string> = {
  surface: colors.surface,
  plain: colors.transparent,
  soft: colors.forestSoft,
  ghostLight: colors.transparent,
  dark: colors.forestDeep,
};

const hoverBackgrounds: Record<IconButtonVariant, string> = {
  surface: colors.surfaceMuted,
  plain: colors.surfaceStrong,
  soft: colors.iconSoftHover,
  ghostLight: 'rgba(255, 255, 255, 0.12)',
  dark: colors.iconDarkHover,
};

export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'plain',
  size = 40,
  radius = 8,
  disabled = false,
  active = false,
  style,
  testID,
}: IconButtonProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: active }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      hitSlop={4}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor:
            variant === 'surface' && hovered
              ? hoverBackgrounds.surface
              : hovered
                ? hoverBackgrounds[variant]
                : backgrounds[variant],
        },
        variant === 'surface' && styles.surface,
        variant === 'surface' && shadows.subtle,
        active && styles.active,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    userSelect: 'none',
    flexShrink: 0,
  },
  surface: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  active: {
    backgroundColor: colors.forestSoft,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  disabled: {
    opacity: 0.38,
  },
});
