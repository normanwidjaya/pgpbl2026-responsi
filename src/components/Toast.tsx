import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { colors, radii, shadows } from '../theme/tokens';

export type ToastTone = 'success' | 'info' | 'error';

export interface ToastData {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastProps {
  toast: ToastData | null;
  style?: StyleProp<ViewStyle>;
}

/**
 * Non-blocking feedback pill shown briefly after an action. It uses
 * pointerEvents="none" so it never steals taps from the map.
 */
export function Toast({ toast, style }: ToastProps) {
  if (!toast) return null;

  const iconName =
    toast.tone === 'success'
      ? 'checkmark-circle'
      : toast.tone === 'error'
        ? 'alert-circle'
        : 'information-circle';
  const iconColor = toast.tone === 'error' ? colors.toastErrorText : colors.lime;
  const backgroundColor =
    toast.tone === 'error' ? colors.toastErrorBackground : colors.toastBackground;

  return (
    <View
      pointerEvents="none"
      style={[styles.wrapper, style]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      testID="toast"
    >
      <View style={[styles.pill, { backgroundColor }]}>
        <Ionicons name={iconName} size={17} color={iconColor} />
        <AppText
          variant="bodyMedium"
          color={colors.toastText}
          numberOfLines={2}
          style={styles.message}
        >
          {toast.message}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 60,
    alignItems: 'center',
    paddingHorizontal: 16,
    maxWidth: '94%',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.toastBorder,
    maxWidth: 460,
    ...shadows.subtle,
  },
  message: {
    flexShrink: 1,
    fontSize: 12.5,
    lineHeight: 17.5,
  },
});
