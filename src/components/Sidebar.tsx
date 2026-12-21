import React, { useEffect, useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './ui/AppText';
import { BrandMark } from './BrandMark';
import { StorageCard } from './StorageCard';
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
import { colors, fonts, layout, radii, shadows } from '../theme/tokens';

interface SidebarProps {
  features: MapFeature[];
  loading: boolean;
  selectedFeature: MapFeature | null;
  mode: MapMode;
  busy: boolean;
  storageMode: StorageMode;
  connected: boolean;
  projectId?: string | null;
  hasError: boolean;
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
  onOpenStatus: () => void;
}

/**
 * Left-hand workspace for laptop/desktop widths: app header, map title,
 * creation tools, the saved-object list (or one object's detail), and storage
 * status. Deliberately reads like a field notebook index rather than a landing
 * page — no hero copy, no decorative gradients.
 */
export function Sidebar({
  features,
  loading,
  selectedFeature,
  mode,
  busy,
  storageMode,
  connected,
  projectId,
  hasError,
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
  onOpenStatus,
}: SidebarProps) {
  const insets = useSafeAreaInsets();
  const selectedCaseItem = getCaseStudyPolygon(caseStudy, selectedCase);
  const scrollRef = useRef<ScrollViewInstance | null>(null);

  // Switching tabs or selecting an object should reveal the top of that view,
  // not preserve a previous deep scroll position inside the sidebar.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [
    activeView,
    selectedCase?.layerId,
    selectedCase?.polygonId,
    selectedFeature?.id,
  ]);

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: Math.max(insets.top, 14),
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
      testID="sidebar"
    >
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <BrandMark size={30} />
          <View>
            <AppText style={styles.brandName} color={colors.ink}>
              Spatiora
            </AppText>
            <AppText style={styles.brandTag} color={colors.muted}>
              Catatan peta lapangan
            </AppText>
          </View>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <WorkspaceTabs
          value={activeView}
          onChange={onChangeView}
          disabled={mode !== 'browse' || busy}
          mineCount={features.length}
          style={styles.tabs}
        />

        {activeView === 'case' ? (
          selectedCaseItem ? (
            <View style={styles.detailCard}>
              <CaseStudyPolygonDetail
                layer={selectedCaseItem.layer}
                polygon={selectedCaseItem.polygon}
                onBack={onClearCaseSelection}
                onFocus={onFocusCasePolygon}
              />
            </View>
          ) : (
            <CaseStudyPanel
              dataset={caseStudy}
              visibleLayerIds={visibleCaseLayerIds}
              onToggleLayer={onToggleCaseLayer}
            />
          )
        ) : selectedFeature ? (
          <View style={styles.detailCard}>
            <FeatureDetail
              feature={selectedFeature}
              variant="sidebar"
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
        ) : (
          <>
            <View style={styles.mapHeading}>
              <AppText style={styles.mapTitle} color={colors.ink}>
                Peta Yogyakarta
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                Yogyakarta, DIY
                {loading ? '' : ` · ${features.length} objek`}
              </AppText>
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText variant="subheading" color={colors.ink}>
                  Tambah objek
                </AppText>
                <AppText variant="tiny" color={colors.muted}>
                  {mode === 'browse'
                    ? 'Pilih salah satu'
                    : 'Selesaikan di peta'}
                </AppText>
              </View>
              <CreateActions
                onSelect={onCreate}
                disabled={loading || mode !== 'browse' || busy}
                variant="sidebar"
              />
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText variant="subheading" color={colors.ink}>
                  Daftar objek
                </AppText>
                {features.length > 1 ? (
                  <AppText variant="tiny" color={colors.muted}>
                    Terbaru di atas
                  </AppText>
                ) : null}
              </View>
              {loading ? (
                <LoadingList />
              ) : features.length === 0 ? (
                <EmptyState variant="sidebar" storageMode={storageMode} />
              ) : (
                <FeatureList
                  features={features}
                  onSelect={onSelectFeature}
                  disabled={mode !== 'browse' || busy}
                />
              )}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <StorageCard
          mode={storageMode}
          connected={connected}
          hasError={hasError}
          projectId={projectId}
          onPress={onOpenStatus}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: layout.sidebarWidth,
    height: '100%',
    backgroundColor: colors.paper,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    overflow: 'hidden',
    zIndex: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandName: {
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 22,
    letterSpacing: -0.35,
  },
  brandTag: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    lineHeight: 14,
    marginTop: 1,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 18,
  },
  tabs: {
    marginBottom: 16,
  },
  mapHeading: {
    marginBottom: 18,
  },
  mapTitle: {
    fontFamily: fonts.bold,
    fontSize: 23,
    lineHeight: 29,
    letterSpacing: -0.55,
    marginBottom: 2,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  detailCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    ...shadows.card,
  },
  footer: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.paper,
    zIndex: 1,
  },
});
