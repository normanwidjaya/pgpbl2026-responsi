import React from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import brandMark from '../../assets/brand-mark.png';

interface BrandMarkProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
}

/**
 * The Spatiora logomark. It comes from the same generator as the app icon,
 * so the in-app brand and the installed icon always match.
 */
export function BrandMark({ size = 36, style }: BrandMarkProps) {
  return (
    <Image
      source={brandMark}
      accessibilityLabel="Logo Spatiora"
      resizeMode="contain"
      style={[{ width: size, height: size }, style]}
    />
  );
}
