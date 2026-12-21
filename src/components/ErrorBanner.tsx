import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { colors, radii } from '../theme/tokens';

interface ErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

/**
 * Persistent, dismissible error card for storage/connectivity failures. It is
 * intentionally more visible than a toast so a failed Firebase write is never
 * silently ignored.
 */
export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <View
      accessibilityLiveRegion="assertive"
      accessibilityRole="alert"
      testID="error-banner"
      style={styles.root}
    >
      <View style={styles.iconWrap}>
        <Ionicons
          name="alert-circle-outline"
          size={18}
          color={colors.danger}
        />
      </View>
      <View style={styles.copy}>
        <AppText variant="subheading" color={colors.danger}>
          Penyimpanan bermasalah
        </AppText>
        <AppText
          variant="caption"
          color={colors.errorTextStrong}
          style={styles.message}
          numberOfLines={3}
        >
          {message}
        </AppText>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tutup pesan kesalahan"
        onPress={onDismiss}
        hitSlop={8}
        testID="error-dismiss"
        style={({ pressed }) => [
          styles.close,
          pressed && { opacity: 0.65 },
        ]}
      >
        <Ionicons name="close" size={16} color={colors.danger} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: radii.lg,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.errorTint,
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  message: {
    marginTop: 1,
    lineHeight: 16.5,
  },
  close: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
  },
});
