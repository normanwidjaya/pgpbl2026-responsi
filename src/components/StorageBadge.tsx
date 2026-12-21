import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { getStoragePresentation } from '../lib/storageStatus';
import type { StorageMode } from '../data/contracts';
import { colors, radii, shadows } from '../theme/tokens';

interface StorageBadgeProps {
  mode: StorageMode;
  connected: boolean;
  hasError?: boolean;
  projectId?: string | null;
  onPress: () => void;
}

/**
 * Compact storage status pill shown on phones and tablets. Tapping it opens
 * the Firebase connection status.
 */
export function StorageBadge({
  mode,
  connected,
  hasError,
  projectId,
  onPress,
}: StorageBadgeProps) {
  const [hovered, setHovered] = useState(false);
  const presentation = getStoragePresentation({
    mode,
    connected,
    hasError,
    projectId,
  });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Status penyimpanan: ${presentation.title}. ${presentation.description} Ketuk untuk melihat status koneksi.`}
      accessibilityHint="Menampilkan status koneksi Firebase"
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID="storage-badge"
      style={({ pressed }) => [
        styles.badge,
        hovered && styles.badgeHover,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[styles.dotRing, { backgroundColor: presentation.toneSoft }]}
      >
        <View
          style={[styles.dot, { backgroundColor: presentation.toneColor }]}
        />
      </View>
      <AppText variant="caption" color={colors.inkSoft} numberOfLines={1}>
        {presentation.compactLabel}
      </AppText>
      <Ionicons
        name="information-circle-outline"
        size={15}
        color={colors.muted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingLeft: 8,
    paddingRight: 10,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    cursor: 'pointer',
    userSelect: 'none',
    ...shadows.subtle,
  },
  badgeHover: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.borderStrong,
  },
  pressed: {
    opacity: 0.82,
  },
  dotRing: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
