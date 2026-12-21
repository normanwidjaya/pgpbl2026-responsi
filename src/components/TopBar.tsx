import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './ui/AppText';
import { BrandMark } from './BrandMark';
import { StorageBadge } from './StorageBadge';
import type { StorageMode } from '../data/contracts';
import { colors, fonts, radii, shadows } from '../theme/tokens';

interface TopBarProps {
  isTablet: boolean;
  storageMode: StorageMode;
  connected: boolean;
  hasError: boolean;
  projectId?: string | null;
  /** Active map title shown beside the brand on tablet widths. */
  mapTitle?: string;
  onOpenStatus: () => void;
}

/**
 * Floating header for phone and tablet layouts. The map runs underneath it
 * edge-to-edge, so the bars are individual pills rather than a full-width slab.
 */
export function TopBar({
  isTablet,
  storageMode,
  connected,
  hasError,
  projectId,
  mapTitle = 'Peta Yogyakarta',
  onOpenStatus,
}: TopBarProps) {
  const insets = useSafeAreaInsets();
  const gutter = isTablet ? 20 : 12;
  const top = Math.max(insets.top, 6) + 10;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.root, { top, left: gutter, right: gutter }]}
    >
      <View style={styles.brandPill} testID="topbar-brand">
        <BrandMark size={26} />
        <AppText color={colors.ink} style={styles.brandName}>
          Spatiora
        </AppText>
        {isTablet ? (
          <>
            <View style={styles.divider} />
            <AppText variant="caption" color={colors.muted} numberOfLines={1}>
              {mapTitle}
            </AppText>
          </>
        ) : null}
      </View>
      <StorageBadge
        mode={storageMode}
        connected={connected}
        hasError={hasError}
        projectId={projectId}
        onPress={onOpenStatus}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    zIndex: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    paddingLeft: 7,
    paddingRight: 13,
    gap: 6,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    flexShrink: 1,
    minWidth: 0,
    ...shadows.floating,
  },
  brandName: {
    fontFamily: fonts.bold,
    fontSize: 16.5,
    lineHeight: 21,
    letterSpacing: -0.3,
  },
  divider: {
    width: 1,
    height: 18,
    backgroundColor: colors.border,
    marginHorizontal: 3,
  },
});
