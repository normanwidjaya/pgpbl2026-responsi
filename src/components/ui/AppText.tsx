import React from 'react';
import {
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { colors, fonts } from '../../theme/tokens';

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subheading'
  | 'body'
  | 'bodyMedium'
  | 'caption'
  | 'tiny'
  | 'eyebrow'
  | 'mono'
  | 'monoStrong'
  | 'button';

const variantStyles: Record<TextVariant, TextStyle> = {
  display: {
    fontFamily: fonts.extrabold,
    fontSize: 31,
    lineHeight: 38,
    letterSpacing: -1,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
  },
  heading: {
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 23,
    letterSpacing: -0.25,
  },
  subheading: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 20.5,
  },
  bodyMedium: {
    fontFamily: fonts.medium,
    fontSize: 13.5,
    lineHeight: 20.5,
  },
  caption: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    lineHeight: 16,
  },
  tiny: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    lineHeight: 14,
  },
  eyebrow: {
    fontFamily: fonts.semibold,
    fontSize: 11.5,
    lineHeight: 16,
    letterSpacing: 0.05,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 11.5,
    lineHeight: 17,
    letterSpacing: -0.15,
  },
  monoStrong: {
    fontFamily: fonts.monoMedium,
    fontSize: 12.5,
    lineHeight: 18,
    letterSpacing: -0.2,
  },
  button: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: -0.1,
  },
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: string;
}

/**
 * Typography primitive. Always use this instead of raw <Text> so the
 * Plus Jakarta Sans / JetBrains Mono type scale stays consistent.
 */
export function AppText({
  variant = 'body',
  color = colors.ink,
  style,
  ...rest
}: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[styles.base, variantStyles[variant], { color }, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    fontFamily: fonts.regular,
    includeFontPadding: false,
  },
});
