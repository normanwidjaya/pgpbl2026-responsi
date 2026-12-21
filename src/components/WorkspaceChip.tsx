import React from 'react';
import { StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppText } from './ui/AppText';
import { mapConfig } from '../config/map';
import { colors, fonts, radii, shadows } from '../theme/tokens';

interface WorkspaceChipProps {
  /** Active map title; defaults to the original Yogyakarta workspace. */
  title?: string;
  /** Secondary location label; defaults to the Yogyakarta area. */
  areaLabel?: string;
}

/**
 * Desktop-only map overlay: a small, quiet label naming the active map.
 */
export function WorkspaceChip({
  title = 'Peta Yogyakarta',
  areaLabel = mapConfig.areaLabel,
}: WorkspaceChipProps) {
  return (
    <View style={styles.chip} testID="workspace-chip">
      <MaterialCommunityIcons
        name="map-outline"
        size={16}
        color={colors.inkSoft}
      />
      <AppText color={colors.ink} style={styles.title}>
        {title}
      </AppText>
      <View style={styles.divider} />
      <AppText variant="caption" color={colors.muted}>
        {areaLabel}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 40,
    paddingHorizontal: 11,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.subtle,
  },
  title: {
    fontFamily: fonts.semibold,
    fontSize: 13.5,
    lineHeight: 18,
  },
  divider: {
    width: 1,
    height: 16,
    backgroundColor: colors.border,
    marginHorizontal: 1,
  },
});
