import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './AppText';
import { colors, radii } from '../../theme/tokens';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'dangerSoft'
  | 'lime'
  | 'ghostLight';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  icon?: IoniconName;
  iconPosition?: 'left' | 'right';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}

interface VariantStyle {
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  hoverColor: string;
}

const variantStyles: Record<ButtonVariant, VariantStyle> = {
  primary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    textColor: colors.white,
    hoverColor: colors.primaryHover,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    textColor: colors.ink,
    hoverColor: colors.surfaceMuted,
  },
  ghost: {
    backgroundColor: colors.transparent,
    borderColor: colors.transparent,
    textColor: colors.inkSoft,
    hoverColor: colors.surfaceStrong,
  },
  danger: {
    backgroundColor: colors.dangerSolid,
    borderColor: colors.dangerSolid,
    textColor: colors.white,
    hoverColor: colors.dangerSolidHover,
  },
  dangerSoft: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
    textColor: colors.danger,
    hoverColor: colors.dangerSoftHover,
  },
  lime: {
    backgroundColor: colors.lime,
    borderColor: colors.lime,
    textColor: colors.forestDeep,
    hoverColor: colors.limeHover,
  },
  ghostLight: {
    backgroundColor: colors.transparent,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    textColor: colors.cream,
    hoverColor: 'rgba(255, 255, 255, 0.10)',
  },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'left',
  disabled = false,
  loading = false,
  style,
  testID,
  accessibilityLabel,
}: ButtonProps) {
  const [hovered, setHovered] = useState(false);
  const palette = variantStyles[variant];
  const inactive = disabled || loading;
  const iconColor = palette.textColor;

  const iconNode = loading ? (
    <ActivityIndicator size="small" color={palette.textColor} />
  ) : icon ? (
    <Ionicons name={icon} size={size === 'sm' ? 15 : 17} color={iconColor} />
  ) : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.small : styles.medium,
        {
          backgroundColor: hovered ? palette.hoverColor : palette.backgroundColor,
          borderColor: palette.borderColor,
        },
        pressed && styles.pressed,
        inactive && styles.disabled,
        style,
      ]}
    >
      {iconPosition === 'left' && iconNode ? (
        <View style={styles.iconLeft}>{iconNode}</View>
      ) : null}
      <AppText
        variant="button"
        color={palette.textColor}
        numberOfLines={1}
        style={styles.label}
      >
        {label}
      </AppText>
      {iconPosition === 'right' && iconNode ? (
        <View style={styles.iconRight}>{iconNode}</View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    cursor: 'pointer',
    userSelect: 'none',
  },
  medium: {
    height: 44,
    borderRadius: radii.md,
    paddingHorizontal: 16,
  },
  small: {
    height: 36,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
  },
  label: {
    flexShrink: 1,
  },
  iconLeft: {
    marginRight: 7,
  },
  iconRight: {
    marginLeft: 7,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.45,
  },
});
