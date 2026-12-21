import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { IconButton } from './ui/IconButton';
import { colors, radii, shadows } from '../theme/tokens';

interface MapControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  onFitAll: () => void;
  locating?: boolean;
  canFitAll?: boolean;
}

/**
 * Compact vertical map toolbar: zoom, my location, and fit-to-content.
 * Positioned by the workspace so the same control group works on all layouts.
 */
export function MapControls({
  onZoomIn,
  onZoomOut,
  onLocate,
  onFitAll,
  locating = false,
  canFitAll = false,
}: MapControlsProps) {
  return (
    <View style={styles.toolbar} testID="map-controls">
      <IconButton
        icon={
          <MaterialCommunityIcons
            name="plus"
            size={21}
            color={colors.inkSoft}
          />
        }
        accessibilityLabel="Perbesar peta"
        onPress={onZoomIn}
        variant="plain"
        size={38}
        radius={8}
        testID="map-zoom-in"
      />
      <IconButton
        icon={
          <MaterialCommunityIcons
            name="minus"
            size={21}
            color={colors.inkSoft}
          />
        }
        accessibilityLabel="Perkecil peta"
        onPress={onZoomOut}
        variant="plain"
        size={38}
        radius={8}
        testID="map-zoom-out"
      />
      <View style={styles.divider} />
      <IconButton
        icon={
          locating ? (
            <ActivityIndicator size="small" color={colors.forest} />
          ) : (
            <MaterialCommunityIcons
              name="crosshairs-gps"
              size={19}
              color={colors.inkSoft}
            />
          )
        }
        accessibilityLabel="Tampilkan lokasi saya"
        onPress={onLocate}
        variant="plain"
        size={38}
        radius={8}
        disabled={locating}
        testID="map-locate"
      />
      <IconButton
        icon={
          <MaterialCommunityIcons
            name="fit-to-screen-outline"
            size={19}
            color={colors.inkSoft}
          />
        }
        accessibilityLabel="Tampilkan semua objek di peta"
        onPress={onFitAll}
        variant="plain"
        size={38}
        radius={8}
        disabled={!canFitAll}
        testID="map-fit-all"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    alignItems: 'center',
    padding: 3,
    gap: 1,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.subtle,
  },
  divider: {
    width: 22,
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
});
