import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText } from './ui/AppText';
import { colors, radii } from '../theme/tokens';

interface LoadingListProps {
  label?: string;
}

/**
 * Calm loading placeholder shown while the initial repository snapshot is
 * being read (localStorage is instant; Firebase may take a network round-trip).
 */
export function LoadingList({
  label = 'Memuat objek dari penyimpanan…',
}: LoadingListProps) {
  return (
    <View style={styles.root} testID="feature-loading">
      <View style={styles.skeletonRow}>
        <View style={styles.skeletonIcon} />
        <View style={styles.skeletonCopy}>
          <View style={[styles.skeletonLine, { width: '46%' }]} />
          <View style={[styles.skeletonLine, { width: '72%', marginTop: 7 }]} />
        </View>
      </View>
      <View style={styles.labelRow}>
        <ActivityIndicator size="small" color={colors.forest} />
        <AppText variant="caption" color={colors.muted}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  skeletonIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.surfaceStrong,
  },
  skeletonCopy: {
    flex: 1,
  },
  skeletonLine: {
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.surfaceStrong,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
});
