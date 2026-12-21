import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppText } from './ui/AppText';
import { FEATURE_ACTION_ICONS } from './ui/featureIcons';
import {
  FEATURE_COLORS,
  FEATURE_TYPE_META,
  FEATURE_TYPES,
  type FeatureType,
} from '../domain/feature';
import { colors, radii } from '../theme/tokens';

interface CreateActionsProps {
  onSelect: (type: FeatureType) => void;
  disabled?: boolean;
  variant?: 'sidebar' | 'sheet';
}

interface ActionCardProps {
  type: FeatureType;
  onPress: () => void;
  disabled: boolean;
  variant: 'sidebar' | 'sheet';
}

function ActionCard({ type, onPress, disabled, variant }: ActionCardProps) {
  const [hovered, setHovered] = useState(false);
  const meta = FEATURE_TYPE_META[type];
  const palette = FEATURE_COLORS[meta.defaultColor];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tambah ${meta.label.toLowerCase()}: ${meta.description}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={`create-${type}`}
      style={({ pressed }) => [
        styles.card,
        variant === 'sheet' ? styles.cardSheet : styles.cardSidebar,
        hovered &&
          !disabled && [styles.cardHover, { borderColor: palette.hex }],
        pressed && styles.cardPressed,
        disabled && styles.disabled,
      ]}
    >
      <MaterialCommunityIcons
        name={FEATURE_ACTION_ICONS[type]}
        size={21}
        color={palette.hex}
        style={styles.icon}
      />
      <AppText variant="subheading" color={colors.ink} numberOfLines={1}>
        {meta.label}
      </AppText>
      <AppText
        variant="tiny"
        color={colors.muted}
        numberOfLines={2}
        style={styles.description}
      >
        {meta.description}
      </AppText>
    </Pressable>
  );
}

/**
 * The three primary creation actions. Kept as a single row so the tools are
 * always visible above the fold on a phone.
 */
export function CreateActions({
  onSelect,
  disabled = false,
  variant = 'sidebar',
}: CreateActionsProps) {
  return (
    <View style={styles.row}>
      {FEATURE_TYPES.map((type) => (
        <ActionCard
          key={type}
          type={type}
          onPress={() => onSelect(type)}
          disabled={disabled}
          variant={variant}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 9,
  },
  card: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    cursor: 'pointer',
    userSelect: 'none',
  },
  cardSidebar: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 11,
  },
  cardSheet: {
    paddingHorizontal: 10,
    paddingTop: 9,
    paddingBottom: 10,
  },
  cardHover: {
    backgroundColor: colors.surfaceMuted,
  },
  cardPressed: {
    opacity: 0.82,
  },
  icon: {
    marginBottom: 7,
  },
  description: {
    marginTop: 2,
    lineHeight: 14.5,
  },
  disabled: {
    opacity: 0.45,
  },
});
