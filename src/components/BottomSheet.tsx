import React, { useEffect, useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './ui/AppText';
import { CreateActions } from './CreateActions';
import { FeatureList } from './FeatureList';
import { FeatureDetail } from './FeatureDetail';
import { EmptyState } from './EmptyState';
import { LoadingList } from './LoadingList';
import { WorkspaceTabs, type WorkspaceView } from './WorkspaceTabs';
import { CaseStudyPanel } from './caseStudy/CaseStudyPanel';
import { CaseStudyPolygonDetail } from './caseStudy/CaseStudyPolygonDetail';
import type { FeatureColor, FeatureType, MapFeature } from '../domain/feature';
import {
  getCaseStudyPolygon,
  type CaseStudyDataset,
  type CaseStudySelection,
} from '../domain/caseStudy';
import type { MapMode } from './map/types';
import type { StorageMode } from '../data/contracts';
import { colors, fonts, layout, shadows } from '../theme/tokens';

interface BottomSheetProps {
  height: number;
  isTablet: boolean;
  features: MapFeature[];
  loading: boolean;
  selectedFeature: MapFeature | null;
  mode: MapMode;
  busy: boolean;
  storageMode: StorageMode;
  connected: boolean;
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  caseStudy: CaseStudyDataset;
  visibleCaseLayerIds: readonly string[];
  onToggleCaseLayer: (layerId: string) => void;
  selectedCase: CaseStudySelection | null;
  onClearCaseSelection: () => void;
  onFocusCasePolygon: () => void;
  onCreate: (type: FeatureType) => void;
  onSelectFeature: (id: string) => void;
  onBack: () => void;
  onEdit: (focus: 'name' | 'description') => void;
  onDelete: () => void;
  onFocus: () => void;
  onColorChange: (color: FeatureColor) => void;
}

/**
 * Docked bottom sheet for phones and portrait tablets. It sits below the map
 * (never on top of it), so the attribution and drawing surface stay visible.
 */
export function BottomSheet({
  height,
  isTablet,
  features,
  loading,
  selectedFeature,
  mode,
  busy,
  storageMode,
  connected,
  activeView,
  onChangeView,
  caseStudy,
  visibleCaseLayerIds,
  onToggleCaseLayer,
  selectedCase,
  onClearCaseSelection,
  onFocusCasePolygon,
  onCreate,
  onSelectFeature,
  onBack,
  onEdit,
  onDelete,
  onFocus,
  onColorChange,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const gutter = isTablet ? 24 : 16;
  const bottomPad = Math.max(insets.bottom, 8) + 8;
  const selectedCaseItem = getCaseStudyPolygon(caseStudy, selectedCase);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  // The sheet body swaps between list, case overview, and two detail views.
  // Reset its scroll offset so a detail never opens midway down (which would
  // hide the title and back button on a phone).
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [
    activeView,
    selectedCase?.layerId,
    selectedCase?.polygonId,
    selectedFeature?.id,
  ]);

  const mineDetail = selectedFeature ? (
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.detailContent,
        { paddingHorizontal: gutter, paddingBottom: bottomPad + 6 },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.innerWide}>
        <FeatureDetail
          feature={selectedFeature}
          variant="sheet"
          storageMode={storageMode}
          connected={connected}
          busy={busy}
          onBack={onBack}
          onEdit={onEdit}
          onDelete={onDelete}
          onFocus={onFocus}
          onColorChange={onColorChange}
        />
      </View>
    </ScrollView>
  ) : null;

  return (
    <View
      style={[
        styles.root,
        {
          height: Math.min(height, Math.max(240, windowHeight - 100)),
          paddingBottom: bottomPad,
          borderTopLeftRadius: isTablet ? 18 : 16,
          borderTopRightRadius: isTablet ? 18 : 16,
        },
      ]}
      testID="bottom-sheet"
    >
      <View
        style={[
          styles.tabsWrap,
          { paddingHorizontal: gutter, paddingTop: isTablet ? 14 : 10 },
        ]}
      >
        <WorkspaceTabs
          value={activeView}
          onChange={onChangeView}
          disabled={mode !== 'browse' || busy}
          mineCount={features.length}
        />
      </View>

      {activeView === 'case' ? (
        selectedCaseItem ? (
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={[
              styles.detailContent,
              { paddingHorizontal: gutter },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.innerWide}>
              <CaseStudyPolygonDetail
                layer={selectedCaseItem.layer}
                polygon={selectedCaseItem.polygon}
                onBack={onClearCaseSelection}
                onFocus={onFocusCasePolygon}
              />
            </View>
          </ScrollView>
        ) : (
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={[
              styles.caseContent,
              { paddingHorizontal: gutter },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.innerWide}>
              <CaseStudyPanel
                dataset={caseStudy}
                visibleLayerIds={visibleCaseLayerIds}
                onToggleLayer={onToggleCaseLayer}
              />
            </View>
          </ScrollView>
        )
      ) : mineDetail ?? (
        <>
          <View
            style={[styles.header, { paddingHorizontal: gutter }]}
          >
            <View style={styles.titleRow}>
              <AppText color={colors.ink} style={styles.title}>
                Daftar objek
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                {features.length}
              </AppText>
            </View>
            <AppText variant="caption" color={colors.muted}>
              Peta Yogyakarta
            </AppText>
          </View>
          <View style={[styles.actions, { paddingHorizontal: gutter }]}>
            <CreateActions
              onSelect={onCreate}
              disabled={loading || mode !== 'browse' || busy}
              variant="sheet"
            />
          </View>
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={[
              styles.listContent,
              { paddingHorizontal: gutter },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={[styles.innerWide, styles.listInner]}>
              {loading ? (
                <LoadingList />
              ) : features.length === 0 ? (
                <EmptyState variant="sheet" storageMode={storageMode} />
              ) : (
                <FeatureList
                  features={features}
                  onSelect={onSelectFeature}
                  disabled={mode !== 'browse' || busy}
                />
              )}
            </View>
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    overflow: 'hidden',
    flexShrink: 0,
    zIndex: 12,
    ...shadows.sheet,
  },
  tabsWrap: {
    paddingBottom: 2,
    flexShrink: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    paddingBottom: 10,
    gap: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.25,
  },
  actions: {
    paddingBottom: 11,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  listContent: {
    paddingTop: 2,
    paddingBottom: 6,
  },
  caseContent: {
    paddingTop: 9,
    paddingBottom: 8,
  },
  listInner: {
    flex: 1,
  },
  detailContent: {
    paddingTop: 14,
    paddingBottom: 12,
  },
  innerWide: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
  },
});
