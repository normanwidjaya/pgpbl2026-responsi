import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppText } from './ui/AppText';
import { FEATURE_ICONS } from './ui/featureIcons';
import {
  FEATURE_COLORS,
  FEATURE_TYPE_META,
  type MapFeature,
} from '../domain/feature';
import { getFeatureMetrics } from '../domain/geometry';
import {
  formatArea,
  formatCoordinateShort,
  formatDistance,
} from '../lib/format';
import { colors, fonts, radii } from '../theme/tokens';

interface FeatureListProps {
  features: MapFeature[];
  onSelect: (id: string) => void;
  disabled?: boolean;
  selectedId?: string | null;
}

function getMetaLine(feature: MapFeature): string {
  const typeLabel = FEATURE_TYPE_META[feature.type].label;
  const metrics = getFeatureMetrics(feature);

  if (feature.type === 'point') {
    return `${typeLabel} · ${formatCoordinateShort(feature.coordinate)}`;
  }
  if (feature.type === 'polyline') {
    return `${typeLabel} · ${formatDistance(
      metrics.lengthMeters,
    )} · ${metrics.vertexCount} titik`;
  }
  return `${typeLabel} · ${formatArea(
    metrics.areaSquareMeters ?? 0,
  )} · ${metrics.vertexCount} titik`;
}

interface FeatureRowProps {
  feature: MapFeature;
  onPress: () => void;
  disabled: boolean;
  selected: boolean;
  last: boolean;
}

function FeatureRow({
  feature,
  onPress,
  disabled,
  selected,
  last,
}: FeatureRowProps) {
  const [hovered, setHovered] = useState(false);
  const palette = FEATURE_COLORS[feature.color];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Buka detail ${feature.name}`}
      accessibilityHint="Menampilkan detail dan pengaturan objek"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={`feature-row-${feature.id}`}
      style={({ pressed }) => [
        styles.row,
        !last && styles.rowDivider,
        hovered && !disabled && styles.rowHover,
        selected && { backgroundColor: palette.soft },
        pressed && styles.rowPressed,
        disabled && styles.rowDisabled,
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: palette.soft }]}>
        <MaterialCommunityIcons
          name={FEATURE_ICONS[feature.type]}
          size={17}
          color={palette.hex}
        />
      </View>
      <View style={styles.copy}>
        <AppText variant="subheading" numberOfLines={1}>
          {feature.name}
        </AppText>
        {feature.description ? (
          <AppText
            variant="caption"
            color={colors.inkSoft}
            numberOfLines={1}
            style={styles.note}
          >
            {feature.description.replace(/\s+/g, ' ')}
          </AppText>
        ) : null}
        <AppText
          variant="tiny"
          color={colors.muted}
          numberOfLines={1}
          style={styles.meta}
        >
          {getMetaLine(feature)}
        </AppText>
      </View>
      <Ionicons
        name="chevron-forward"
        size={14}
        color={colors.faint}
        style={styles.chevron}
      />
    </Pressable>
  );
}

/**
 * Scroll-free list body; the parent decides whether it lives in a ScrollView
 * (sidebar) or a fixed-height sheet body. Rows share one bordered sheet with
 * hairline separators instead of floating as individual cards.
 */
export function FeatureList({
  features,
  onSelect,
  disabled = false,
  selectedId,
}: FeatureListProps) {
  return (
    <View style={styles.list} testID="feature-list">
      {features.map((feature, index) => (
        <FeatureRow
          key={feature.id}
          feature={feature}
          onPress={() => onSelect(feature.id)}
          disabled={disabled}
          selected={selectedId === feature.id}
          last={index === features.length - 1}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 54,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    cursor: 'pointer',
    userSelect: 'none',
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowHover: {
    backgroundColor: colors.surfaceMuted,
  },
  rowPressed: {
    backgroundColor: colors.surfaceStrong,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  iconTile: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  note: {
    marginTop: 1,
    fontStyle: 'italic',
  },
  meta: {
    marginTop: 1,
    fontFamily: fonts.medium,
  },
  chevron: {
    flexShrink: 0,
    marginLeft: 2,
  },
});
