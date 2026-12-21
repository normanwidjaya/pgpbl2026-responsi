import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AppText } from './ui/AppText';
import { Button } from './ui/Button';
import { IconButton } from './ui/IconButton';
import { FEATURE_ICONS } from './ui/featureIcons';
import {
  FEATURE_COLOR_IDS,
  FEATURE_COLORS,
  FEATURE_TYPE_META,
  getFeatureCenter,
  type FeatureColor,
  type MapFeature,
} from '../domain/feature';
import { getFeatureMetrics } from '../domain/geometry';
import {
  formatArea,
  formatDistance,
  formatLatitude,
  formatLongitude,
  formatUpdatedAt,
} from '../lib/format';
import type { StorageMode } from '../data/contracts';
import { colors, fonts, radii } from '../theme/tokens';

interface FeatureDetailProps {
  feature: MapFeature;
  variant: 'sidebar' | 'sheet';
  storageMode: StorageMode;
  connected: boolean;
  busy?: boolean;
  onBack: () => void;
  onEdit: (focus: 'name' | 'description') => void;
  onDelete: () => void;
  onFocus: () => void;
  onColorChange: (color: FeatureColor) => void;
}

interface StatProps {
  label: string;
  value: string;
}

function Stat({ label, value }: StatProps) {
  return (
    <View style={styles.stat}>
      <AppText variant="tiny" color={colors.muted} numberOfLines={1}>
        {label}
      </AppText>
      <AppText
        variant="subheading"
        color={colors.ink}
        numberOfLines={1}
        style={styles.statValue}
      >
        {value}
      </AppText>
    </View>
  );
}

interface ColorSwatchProps {
  color: FeatureColor;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}

function ColorSwatch({
  color,
  selected,
  disabled,
  onPress,
}: ColorSwatchProps) {
  const [hovered, setHovered] = useState(false);
  const swatch = FEATURE_COLORS[color];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Warna ${swatch.label}`}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={`color-${color}`}
      style={({ pressed }) => [
        styles.swatchOuter,
        {
          borderColor: selected
            ? colors.ink
            : hovered
              ? colors.borderStrong
              : colors.transparent,
        },
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.5 },
      ]}
    >
      <View style={[styles.swatchInner, { backgroundColor: swatch.hex }]}>
        {selected ? (
          <Ionicons name="checkmark" size={14} color={colors.white} />
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * Detail view for one saved feature: name, optional note ("Keterangan"), GIS
 * measurements, coordinates, colour, focus and delete actions. Used inside
 * both the sidebar and the phone/tablet sheet.
 */
export function FeatureDetail({
  feature,
  variant,
  storageMode,
  connected,
  busy = false,
  onBack,
  onEdit,
  onDelete,
  onFocus,
  onColorChange,
}: FeatureDetailProps) {
  const [backHovered, setBackHovered] = useState(false);
  const meta = FEATURE_TYPE_META[feature.type];
  const palette = FEATURE_COLORS[feature.color];
  const metrics = getFeatureMetrics(feature);
  const center = getFeatureCenter(feature);
  const isPoint = feature.type === 'point';
  const isSheet = variant === 'sheet';

  const storageNote =
    storageMode === 'local'
      ? 'Draf lokal · belum tersinkron ke Firebase'
      : connected
        ? 'Tersinkron ke Firebase Realtime Database'
        : 'Menunggu koneksi Firebase…';

  return (
    <View style={styles.root} testID="feature-detail">
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke daftar objek"
          onPress={onBack}
          onHoverIn={() => setBackHovered(true)}
          onHoverOut={() => setBackHovered(false)}
          testID="detail-back"
          style={({ pressed }) => [
            styles.backButton,
            backHovered && { backgroundColor: colors.surfaceStrong },
            pressed && { opacity: 0.75 },
          ]}
        >
          <Ionicons name="arrow-back" size={15} color={colors.inkSoft} />
          <AppText variant="caption" color={colors.inkSoft}>
            Semua objek
          </AppText>
        </Pressable>
        <View style={styles.typeTag}>
          <MaterialCommunityIcons
            name={FEATURE_ICONS[feature.type]}
            size={14}
            color={palette.hex}
          />
          <AppText variant="tiny" color={palette.hex} style={styles.typeTagText}>
            {meta.title}
          </AppText>
        </View>
      </View>

      <View style={styles.identityRow}>
        <View style={styles.identityCopy}>
          <AppText variant="title" numberOfLines={2} testID="detail-name">
            {feature.name}
          </AppText>
          <AppText
            variant="tiny"
            color={colors.muted}
            numberOfLines={1}
            style={styles.updatedAt}
          >
            Diperbarui {formatUpdatedAt(feature.updatedAt)}
          </AppText>
        </View>
        <IconButton
          icon={
            <Ionicons
              name="pencil-outline"
              size={16}
              color={colors.inkSoft}
            />
          }
          accessibilityLabel="Ubah nama dan keterangan objek"
          onPress={() => onEdit('name')}
          variant="plain"
          size={36}
          radius={radii.sm}
          disabled={busy}
          testID="detail-rename"
        />
      </View>

      <View style={styles.noteBox}>
        <View style={styles.noteHeader}>
          <AppText variant="bodyMedium" color={colors.muted}>
            Keterangan
          </AppText>
          {feature.description ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ubah keterangan objek"
              onPress={() => onEdit('description')}
              disabled={busy}
              testID="detail-edit-note"
              style={({ pressed }) => [
                styles.noteAction,
                pressed && { opacity: 0.7 },
              ]}
            >
              <AppText variant="caption" color={colors.forest}>
                Ubah
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {feature.description ? (
          <AppText
            variant="body"
            color={colors.ink}
            style={styles.noteText}
            testID="detail-description"
          >
            {feature.description}
          </AppText>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tambah keterangan objek"
            onPress={() => onEdit('description')}
            disabled={busy}
            testID="detail-add-note"
            style={({ pressed }) => [
              styles.noteEmpty,
              pressed && { backgroundColor: colors.surfaceStrong },
              busy && { opacity: 0.55 },
            ]}
          >
            <Ionicons name="add" size={16} color={colors.muted} />
            <AppText variant="caption" color={colors.muted}>
              Tulis keterangan untuk objek ini
            </AppText>
          </Pressable>
        )}
      </View>

      {!isPoint ? (
        <View style={styles.statsRow}>
          {feature.type === 'polygon' ? (
            <Stat
              label="Luas"
              value={formatArea(metrics.areaSquareMeters ?? 0)}
            />
          ) : null}
          <Stat
            label={feature.type === 'polygon' ? 'Keliling' : 'Panjang'}
            value={formatDistance(metrics.lengthMeters)}
          />
          <Stat label="Titik" value={String(metrics.vertexCount)} />
        </View>
      ) : null}

      <View style={styles.coordSection}>
        <View style={styles.coordHeader}>
          <AppText variant="bodyMedium" color={colors.muted}>
            {isPoint ? 'Koordinat' : 'Titik tengah'}
          </AppText>
          <AppText variant="tiny" color={colors.faint}>
            WGS 84
          </AppText>
        </View>
        <View style={styles.coordRows}>
          <View style={styles.coordRow}>
            <AppText variant="caption" color={colors.muted} style={styles.coordAxis}>
              Lintang
            </AppText>
            <AppText variant="monoStrong" color={colors.ink} selectable>
              {formatLatitude(center.latitude)}
            </AppText>
          </View>
          <View style={styles.coordRow}>
            <AppText variant="caption" color={colors.muted} style={styles.coordAxis}>
              Bujur
            </AppText>
            <AppText variant="monoStrong" color={colors.ink} selectable>
              {formatLongitude(center.longitude)}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.colorSection}>
        <View style={styles.colorHeader}>
          <AppText variant="bodyMedium" color={colors.muted}>
            Warna di peta
          </AppText>
          <AppText variant="tiny" color={colors.muted}>
            {palette.label}
          </AppText>
        </View>
        <View style={styles.swatches}>
          {FEATURE_COLOR_IDS.map((colorId) => (
            <ColorSwatch
              key={colorId}
              color={colorId}
              selected={feature.color === colorId}
              disabled={busy}
              onPress={() => onColorChange(colorId)}
            />
          ))}
        </View>
      </View>

      <View style={styles.actionsRow}>
        <Button
          label="Fokus ke peta"
          icon="locate-outline"
          variant="secondary"
          onPress={onFocus}
          disabled={busy}
          style={styles.actionButton}
          testID="detail-focus"
        />
        <Button
          label="Hapus"
          icon="trash-outline"
          variant="dangerSoft"
          onPress={onDelete}
          disabled={busy}
          style={styles.actionButton}
          testID="detail-delete"
        />
      </View>

      <View
        style={[
          styles.storageNote,
          isSheet ? styles.storageNoteSheet : styles.storageNoteSidebar,
        ]}
      >
        <View
          style={[
            styles.storageDot,
            {
              backgroundColor:
                storageMode === 'local'
                  ? colors.warning
                  : connected
                    ? colors.success
                    : colors.warning,
            },
          ]}
        />
        <AppText
          variant="tiny"
          color={colors.muted}
          numberOfLines={1}
          style={styles.storageText}
        >
          {storageNote}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingLeft: 2,
    paddingRight: 8,
    marginLeft: -2,
    borderRadius: radii.xs,
    cursor: 'pointer',
    userSelect: 'none',
  },
  typeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  typeTagText: {
    fontFamily: fonts.semibold,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  identityCopy: {
    flex: 1,
    minWidth: 0,
  },
  updatedAt: {
    marginTop: 3,
  },
  noteBox: {
    backgroundColor: colors.paper,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 4,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 20,
  },
  noteAction: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: radii.xs,
    cursor: 'pointer',
    userSelect: 'none',
  },
  noteText: {
    lineHeight: 20,
  },
  noteEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    marginLeft: -2,
    borderRadius: radii.xs,
    cursor: 'pointer',
    userSelect: 'none',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: 9,
    marginVertical: 1,
  },
  stat: {
    flex: 1,
    minWidth: 0,
  },
  statValue: {
    marginTop: 1,
    fontSize: 14.5,
  },
  coordSection: {
    gap: 6,
  },
  coordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coordRows: {
    gap: 5,
  },
  coordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  coordAxis: {
    flexShrink: 0,
  },
  colorSection: {
    gap: 7,
  },
  colorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  swatches: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  swatchOuter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    userSelect: 'none',
  },
  swatchInner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  actionButton: {
    flex: 1,
  },
  storageNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  storageNoteSidebar: {
    marginTop: -2,
  },
  storageNoteSheet: {
    marginTop: -2,
  },
  storageDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  storageText: {
    flexShrink: 1,
  },
});
