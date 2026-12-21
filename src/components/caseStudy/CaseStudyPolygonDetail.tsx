import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import {
  FEATURE_COLORS,
  type FeatureColorStyle,
} from '../../domain/feature';
import {
  getCaseStudyPolygonCenter,
  getCaseStudyPolygonName,
  type CaseStudyLayer,
  type CaseStudyPolygon,
} from '../../domain/caseStudy';
import {
  formatArea,
  formatLatitude,
  formatLongitude,
} from '../../lib/format';
import { colors, fonts, radii } from '../../theme/tokens';
import { getCaseStudyLayerIcon } from './layerPresentation';

interface CaseStudyPolygonDetailProps {
  layer: CaseStudyLayer;
  polygon: CaseStudyPolygon;
  onBack: () => void;
  onFocus: () => void;
}

function Stat({
  label,
  value,
  palette,
}: {
  label: string;
  value: string;
  palette: FeatureColorStyle;
}) {
  return (
    <View style={styles.stat}>
      <AppText variant="tiny" color={colors.muted} numberOfLines={1}>
        {label}
      </AppText>
      <AppText
        color={colors.ink}
        numberOfLines={1}
        style={[styles.statValue, { borderTopColor: palette.hex }]}
      >
        {value}
      </AppText>
    </View>
  );
}

/**
 * Read-only attribute sheet for one tapped flood polygon. Mirrors the visual
 * language of FeatureDetail without offering edit/delete actions, because the
 * case-study layer is generated sample data and never written to storage.
 */
export function CaseStudyPolygonDetail({
  layer,
  polygon,
  onBack,
  onFocus,
}: CaseStudyPolygonDetailProps) {
  const [backHovered, setBackHovered] = useState(false);
  const palette = FEATURE_COLORS[layer.colorKey] ?? FEATURE_COLORS.ocean;
  const center = getCaseStudyPolygonCenter(polygon);
  const holeCount = Math.max(0, polygon.rings.length - 1);
  const name = getCaseStudyPolygonName(layer, polygon);
  const populationFormatter = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: polygon.population !== undefined && polygon.population >= 10 ? 0 : 2,
  });

  return (
    <View style={styles.root} testID="case-polygon-detail">
      <View style={styles.topRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali ke ringkasan contoh kasus"
          onPress={onBack}
          onHoverIn={() => setBackHovered(true)}
          onHoverOut={() => setBackHovered(false)}
          testID="case-detail-back"
          style={({ pressed }) => [
            styles.backButton,
            backHovered && { backgroundColor: colors.surfaceStrong },
            pressed && { opacity: 0.75 },
          ]}
        >
          <Ionicons name="arrow-back" size={15} color={colors.inkSoft} />
          <AppText variant="caption" color={colors.inkSoft}>
            Ringkasan kasus
          </AppText>
        </Pressable>
        <View style={[styles.layerTag, { backgroundColor: palette.soft }]}>
          <Ionicons
            name={getCaseStudyLayerIcon(layer.id)}
            size={13}
            color={palette.hex}
          />
          <AppText
            variant="tiny"
            color={palette.hex}
            numberOfLines={1}
            style={styles.layerTagText}
          >
            {layer.name}
          </AppText>
        </View>
      </View>

      <View>
        <AppText variant="title" testID="case-detail-name">
          {name}
        </AppText>
        <AppText
          variant="caption"
          color={colors.muted}
          style={styles.identityLine}
        >
          Poligon {polygon.number} dari {layer.polygons.length}
          {holeCount > 0
            ? ` · ${holeCount} lubang dipertahankan`
            : ''}
        </AppText>
      </View>

      <View style={styles.statsRow}>
        <Stat
          label="Luas poligon"
          value={formatArea(polygon.areaHa * 10_000)}
          palette={palette}
        />
        {polygon.population !== undefined ? (
          <Stat
            label="Penduduk*"
            value={`${populationFormatter.format(polygon.population)} jiwa`}
            palette={FEATURE_COLORS.amber}
          />
        ) : null}
        <Stat
          label="Piksel sumber"
          value={new Intl.NumberFormat('id-ID').format(polygon.pixelCount)}
          palette={FEATURE_COLORS.slate}
        />
      </View>
      {polygon.population !== undefined ? (
        <AppText variant="tiny" color={colors.muted} style={styles.statNote}>
          *Estimasi jumlah penduduk terdampak berasal dari atribut{' '}
          <AppText variant="mono" color={colors.muted}>
            penduduk
          </AppText>{' '}
          pada shapefile.
        </AppText>
      ) : null}

      <View style={styles.infoBox}>
        <AppText variant="bodyMedium" color={colors.muted}>
          Tentang lapisan
        </AppText>
        <AppText variant="body" color={colors.ink} style={styles.infoText}>
          {layer.description}
        </AppText>
      </View>

      <View style={styles.coordSection}>
        <View style={styles.coordHeader}>
          <AppText variant="bodyMedium" color={colors.muted}>
            Titik tengah (bbox)
          </AppText>
          <AppText variant="tiny" color={colors.faint}>
            WGS 84
          </AppText>
        </View>
        <View style={styles.coordRows}>
          <View style={styles.coordRow}>
            <AppText
              variant="caption"
              color={colors.muted}
              style={styles.coordAxis}
            >
              Lintang
            </AppText>
            <AppText variant="monoStrong" color={colors.ink} selectable>
              {formatLatitude(center.latitude)}
            </AppText>
          </View>
          <View style={styles.coordRow}>
            <AppText
              variant="caption"
              color={colors.muted}
              style={styles.coordAxis}
            >
              Bujur
            </AppText>
            <AppText variant="monoStrong" color={colors.ink} selectable>
              {formatLongitude(center.longitude)}
            </AppText>
          </View>
        </View>
      </View>

      <Button
        label="Fokus ke poligon"
        icon="locate-outline"
        variant="secondary"
        onPress={onFocus}
        testID="case-detail-focus"
      />

      <View style={styles.readOnlyNote}>
        <Ionicons
          name="information-circle-outline"
          size={14}
          color={colors.muted}
        />
        <AppText variant="tiny" color={colors.muted} style={styles.readOnlyText}>
          Data contoh bersifat baca-saja: tidak disimpan ke Firebase dan tidak
          dapat diubah dari sini.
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
    flexShrink: 0,
  },
  layerTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    flexShrink: 1,
    minWidth: 0,
  },
  layerTagText: {
    fontFamily: fonts.semibold,
    flexShrink: 1,
  },
  identityLine: {
    marginTop: 3,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    paddingVertical: 9,
  },
  stat: {
    flex: 1,
    minWidth: 0,
    paddingRight: 6,
  },
  statValue: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    lineHeight: 20,
    letterSpacing: -0.2,
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 2,
    alignSelf: 'flex-start',
  },
  statNote: {
    marginTop: -6,
    lineHeight: 15,
  },
  infoBox: {
    backgroundColor: colors.paper,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 4,
  },
  infoText: {
    lineHeight: 19.5,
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
  readOnlyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 4,
  },
  readOnlyText: {
    flex: 1,
    lineHeight: 15,
  },
});
