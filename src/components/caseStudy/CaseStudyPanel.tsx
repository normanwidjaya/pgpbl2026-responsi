import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '../ui/AppText';
import {
  FEATURE_COLORS,
  type FeatureColorStyle,
} from '../../domain/feature';
import {
  getCaseStudySummary,
  sumCaseStudyAreaHa,
  type CaseStudyDataset,
  type CaseStudyLayer,
} from '../../domain/caseStudy';
import { formatHectares } from '../../lib/format';
import { colors, fonts, radii, shadows } from '../../theme/tokens';
import {
  getCaseStudyLayerIcon,
  getCaseStudyPolygonCountLabel,
} from './layerPresentation';

interface CaseStudyPanelProps {
  dataset: CaseStudyDataset;
  visibleLayerIds: readonly string[];
  onToggleLayer: (layerId: string) => void;
}

interface SummaryCardProps {
  label: string;
  value: string;
  palette: FeatureColorStyle;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  testID: string;
}

const integerFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

function SummaryCard({ label, value, palette, icon, testID }: SummaryCardProps) {
  return (
    <View
      testID={testID}
      style={[styles.summaryCard, { backgroundColor: palette.soft }]}
    >
      <View style={styles.summaryLabelRow}>
        <Ionicons name={icon} size={13} color={palette.hex} />
        <AppText
          variant="tiny"
          color={colors.inkSoft}
          numberOfLines={1}
          style={styles.summaryLabel}
        >
          {label}
        </AppText>
      </View>
      <AppText
        color={colors.ink}
        numberOfLines={1}
        style={styles.summaryValue}
      >
        {value}
      </AppText>
    </View>
  );
}

interface LayerRowProps {
  layer: CaseStudyLayer;
  visible: boolean;
  last: boolean;
  onToggle: () => void;
}

function LayerRow({ layer, visible, last, onToggle }: LayerRowProps) {
  const [hovered, setHovered] = useState(false);
  const palette = FEATURE_COLORS[layer.colorKey] ?? FEATURE_COLORS.ocean;
  const areaHa = sumCaseStudyAreaHa(layer);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={layer.name}
      accessibilityHint={layer.description}
      accessibilityState={{ checked: visible }}
      aria-checked={visible}
      onPress={onToggle}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      testID={`case-layer-toggle-${layer.id}`}
      style={({ pressed }) => [
        styles.layerRow,
        !last && styles.layerRowDivider,
        hovered && styles.layerRowHover,
        pressed && styles.layerRowPressed,
      ]}
    >
      <View
        style={[
          styles.layerIcon,
          { backgroundColor: palette.soft },
          !visible && styles.layerIconMuted,
        ]}
      >
        <Ionicons
          name={getCaseStudyLayerIcon(layer.id)}
          size={17}
          color={palette.hex}
        />
      </View>
      <View style={styles.layerCopy}>
        <AppText
          variant="subheading"
          color={visible ? colors.ink : colors.inkSoft}
          numberOfLines={1}
        >
          {layer.name}
        </AppText>
        <AppText
          variant="tiny"
          color={colors.muted}
          numberOfLines={1}
          style={styles.layerMeta}
        >
          {getCaseStudyPolygonCountLabel(layer.polygons.length)} ·{' '}
          {formatHectares(areaHa)}
        </AppText>
      </View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.switchTrack,
          { backgroundColor: visible ? palette.hex : colors.borderStrong },
        ]}
      >
        <View
          style={[
            styles.switchKnob,
            visible ? styles.switchKnobOn : styles.switchKnobOff,
          ]}
        />
      </View>
    </Pressable>
  );
}

/**
 * Overview of the bundled Sukoharjo flood case: source framing, computed
 * headline numbers, layer toggles (also the map legend) and a data caveat.
 * This is deliberately distinct from the editable "Objek saya" workspace.
 */
export function CaseStudyPanel({
  dataset,
  visibleLayerIds,
  onToggleLayer,
}: CaseStudyPanelProps) {
  const summary = useMemo(() => getCaseStudySummary(dataset), [dataset]);
  const activeCount = dataset.layers.filter((layer) =>
    visibleLayerIds.includes(layer.id),
  ).length;

  return (
    <View style={styles.root} testID="case-study-panel">
      <View style={styles.hero}>
        <View style={styles.kickerRow}>
          <Ionicons name="layers-outline" size={13} color={colors.forest} />
          <AppText
            variant="eyebrow"
            color={colors.forest}
            style={styles.kicker}
            numberOfLines={1}
          >
            CONTOH KASUS · {dataset.periodLabel.toLocaleUpperCase('id-ID')}
          </AppText>
        </View>
        <AppText variant="title" style={styles.title}>
          {dataset.title}
        </AppText>
        <View style={styles.locationRow}>
          <Ionicons
            name="location-outline"
            size={14}
            color={colors.muted}
          />
          <AppText variant="caption" color={colors.inkSoft}>
            {dataset.areaLabel}
          </AppText>
        </View>
        <AppText variant="body" color={colors.inkSoft} style={styles.summary}>
          {dataset.summary}
        </AppText>
      </View>

      <View
        style={styles.summaryGrid}
        testID="case-study-summary"
        accessibilityLabel="Ringkasan contoh kasus"
      >
        <SummaryCard
          label="Luas genangan"
          value={formatHectares(summary.floodedAreaHa)}
          palette={FEATURE_COLORS.ocean}
          icon="water-outline"
          testID="case-stat-genangan"
        />
        <SummaryCard
          label="Pertanian terdampak"
          value={formatHectares(summary.agricultureAreaHa)}
          palette={FEATURE_COLORS.forest}
          icon="leaf-outline"
          testID="case-stat-pertanian"
        />
        <SummaryCard
          label="Permukiman terdampak"
          value={formatHectares(summary.settlementAreaHa)}
          palette={FEATURE_COLORS.clay}
          icon="home-outline"
          testID="case-stat-permukiman"
        />
        <SummaryCard
          label="Estimasi penduduk"
          value={`${integerFormatter.format(summary.estimatedPopulation)} jiwa`}
          palette={FEATURE_COLORS.amber}
          icon="people-outline"
          testID="case-stat-penduduk"
        />
      </View>

      <View>
        <View style={styles.sectionHeader}>
          <AppText variant="subheading" color={colors.ink}>
            Lapisan peta
          </AppText>
          <AppText variant="tiny" color={colors.muted}>
            {activeCount} dari {dataset.layers.length} aktif
          </AppText>
        </View>
        <View style={styles.layerList}>
          {dataset.layers.map((layer, index) => (
            <LayerRow
              key={layer.id}
              layer={layer}
              visible={visibleLayerIds.includes(layer.id)}
              last={index === dataset.layers.length - 1}
              onToggle={() => onToggleLayer(layer.id)}
            />
          ))}
        </View>
        <View style={styles.tapHint}>
          <Ionicons name="finger-print-outline" size={13} color={colors.muted} />
          <AppText variant="tiny" color={colors.muted} style={styles.tapHintText}>
            Ketuk poligon di peta untuk melihat detail atributnya.
          </AppText>
        </View>
      </View>

      <View style={styles.caveatBox}>
        <Ionicons
          name="information-circle-outline"
          size={16}
          color={colors.warning}
          style={styles.caveatIcon}
        />
        <AppText variant="tiny" color={colors.inkSoft} style={styles.caveatText}>
          {dataset.caveat}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 15,
  },
  hero: {
    gap: 3,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 3,
  },
  kicker: {
    fontFamily: fonts.bold,
    fontSize: 10.5,
    letterSpacing: 0.4,
    flexShrink: 1,
  },
  title: {
    marginBottom: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 5,
  },
  summary: {
    lineHeight: 19.5,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryCard: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 0,
    borderRadius: radii.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 3,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  summaryLabel: {
    flexShrink: 1,
    fontSize: 10,
  },
  summaryValue: {
    fontFamily: fonts.bold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 7,
  },
  layerList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    ...shadows.card,
  },
  layerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 55,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    cursor: 'pointer',
    userSelect: 'none',
  },
  layerRowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  layerRowHover: {
    backgroundColor: colors.surfaceMuted,
  },
  layerRowPressed: {
    opacity: 0.8,
  },
  layerIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    flexShrink: 0,
  },
  layerIconMuted: {
    opacity: 0.5,
  },
  layerCopy: {
    flex: 1,
    minWidth: 0,
  },
  layerMeta: {
    marginTop: 1,
  },
  switchTrack: {
    width: 36,
    height: 22,
    borderRadius: 11,
    padding: 3,
    flexShrink: 0,
  },
  switchKnob: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.white,
    boxShadow: '0 1px 2px rgba(15, 35, 28, 0.22)',
  },
  switchKnobOn: {
    transform: [{ translateX: 14 }],
  },
  switchKnobOff: {
    transform: [{ translateX: 0 }],
  },
  tapHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 7,
    paddingHorizontal: 2,
  },
  tapHintText: {
    flex: 1,
  },
  caveatBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  caveatIcon: {
    marginTop: 1,
  },
  caveatText: {
    flex: 1,
    lineHeight: 15.5,
  },
});
