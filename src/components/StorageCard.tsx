import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { getStoragePresentation } from '../lib/storageStatus';
import type { StorageMode } from '../data/contracts';
import { colors, radii } from '../theme/tokens';

interface StorageCardProps {
  mode: StorageMode;
  connected: boolean;
  hasError?: boolean;
  projectId?: string | null;
  onPress: () => void;
}

/**
 * Sidebar storage row. It makes the active persistence mode explicit and
 * doubles as the entry point to the Firebase connection status.
 */
export function StorageCard({
  mode,
  connected,
  hasError,
  projectId,
  onPress,
}: StorageCardProps) {
  const [hovered, setHovered] = useState(false);
  const presentation = getStoragePresentation({
    mode,
    connected,
    hasError,
    projectId,
  });
  const iconName =
    mode === 'local'
      ? 'cloud-offline-outline'
      : hasError
        ? 'warning-outline'
        : connected
          ? 'cloud-done-outline'
          : 'sync-outline';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Status penyimpanan: ${presentation.title}. ${presentation.description} Ketuk untuk melihat status koneksi.`}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID="storage-card"
      style={({ pressed }) => [
        styles.card,
        hovered && styles.cardHover,
        pressed && styles.pressed,
      ]}
    >
      <View
        style={[styles.iconTile, { backgroundColor: presentation.toneSoft }]}
      >
        <Ionicons
          name={iconName}
          size={16}
          color={presentation.toneColor}
        />
      </View>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <AppText variant="bodyMedium" color={colors.ink} numberOfLines={1}>
            {presentation.title}
          </AppText>
          <Ionicons
            name="information-circle-outline"
            size={14}
            color={colors.muted}
          />
        </View>
        <AppText variant="tiny" color={colors.muted} numberOfLines={2}>
          {presentation.description}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={14} color={colors.faint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 6,
    paddingVertical: 7,
    borderRadius: radii.sm,
    backgroundColor: colors.transparent,
    cursor: 'pointer',
    userSelect: 'none',
  },
  cardHover: {
    backgroundColor: colors.surfaceMuted,
  },
  pressed: {
    opacity: 0.8,
  },
  iconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
