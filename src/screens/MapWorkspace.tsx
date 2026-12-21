import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

import { MapCanvas } from '../components/map/MapCanvas';
import type {
  DraftGeometry,
  MapCanvasHandle,
  MapMode,
} from '../components/map/types';
import type { DevicePositionGetter } from '../dom/deviceLocation';
import { TopBar } from '../components/TopBar';
import { WorkspaceChip } from '../components/WorkspaceChip';
import { MapControls } from '../components/MapControls';
import { MapAppearanceMenu } from '../components/MapAppearanceMenu';
import { Sidebar } from '../components/Sidebar';
import { BottomSheet } from '../components/BottomSheet';
import { DrawDock } from '../components/DrawDock';
import { ErrorBanner } from '../components/ErrorBanner';
import { Toast, type ToastData, type ToastTone } from '../components/Toast';
import { StorageStatusDialog } from '../components/dialogs/StorageStatusDialog';
import {
  FeatureFormDialog,
  type FeatureFormValues,
} from '../components/dialogs/FeatureFormDialog';
import { ConfirmDialog } from '../components/dialogs/ConfirmDialog';
import type { WorkspaceView } from '../components/WorkspaceTabs';
import { useFeatureStore } from '../hooks/useFeatureStore';
import { SUKOHARJO_FLOOD_CASE } from '../data/sukoharjoFloodCase';
import {
  getCaseStudyCenter,
  getCaseStudyPolygon,
  getCaseStudyPolygonCenter,
  getCaseStudyPolygonFocusZoom,
  type CaseStudySelection,
} from '../domain/caseStudy';
import {
  FEATURE_TYPE_META,
  getNextFeatureName,
  type Coordinate,
  type FeatureColor,
  type FeatureType,
  type MapFeature,
} from '../domain/feature';
import {
  coordinatesEqual,
  polygonAreaSquareMeters,
  polygonPerimeterMeters,
  polylineLengthMeters,
} from '../domain/geometry';
import {
  formatArea,
  formatDistance,
} from '../lib/format';
import { colors, layout } from '../theme/tokens';
import {
  BASEMAP_STORAGE_KEY,
  DEFAULT_BASEMAP_ID,
  isBasemapId,
  type BasemapId,
} from '../config/map';

type DialogState =
  | { kind: 'storageStatus' }
  | { kind: 'edit'; featureId: string; focus: 'name' | 'description' }
  | { kind: 'delete'; featureId: string }
  | null;

const DEFAULT_MAP_TITLE = 'Peta Yogyakarta';
const CASE_STUDY_QUERY_KEY = 'kasus';
/** Start with the flood extent visible; land-use overlays are one tap away. */
const DEFAULT_VISIBLE_CASE_LAYERS = ['genangan'] as const;

/** Persisted basemap choice; falls back to OpenStreetMap streets. */
function readInitialBasemap(): BasemapId {
  if (typeof window === 'undefined') return DEFAULT_BASEMAP_ID;
  try {
    const stored = window.localStorage.getItem(BASEMAP_STORAGE_KEY);
    return isBasemapId(stored) ? stored : DEFAULT_BASEMAP_ID;
  } catch {
    return DEFAULT_BASEMAP_ID;
  }
}

/** Deep link: `/?kasus=banjir-sukoharjo-2023` opens the sample directly. */
function readInitialView(): WorkspaceView {
  if (typeof window === 'undefined') return 'mine';
  try {
    const requested = new URLSearchParams(window.location.search).get(
      CASE_STUDY_QUERY_KEY,
    );
    return requested === SUKOHARJO_FLOOD_CASE.id ? 'case' : 'mine';
  } catch {
    return 'mine';
  }
}

/** Keep the active workspace shareable/bookmarkable without adding a router. */
function syncViewToUrl(view: WorkspaceView): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    if (view === 'case') {
      url.searchParams.set(CASE_STUDY_QUERY_KEY, SUKOHARJO_FLOOD_CASE.id);
    } else {
      url.searchParams.delete(CASE_STUDY_QUERY_KEY);
    }
    const next = `${url.pathname}${url.search}${url.hash}`;
    const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== current) {
      window.history.replaceState(window.history.state, '', next);
    }
  } catch {
    // URL syncing is a convenience only; never let it break the workspace.
  }
}

const CASE_STUDY_BOUNDS_COORDINATES: Coordinate[] = (() => {
  const { south, west, north, east } = SUKOHARJO_FLOOD_CASE.bounds;
  return [
    { latitude: south, longitude: west },
    { latitude: north, longitude: west },
    { latitude: north, longitude: east },
    { latitude: south, longitude: east },
  ];
})();

/** Geometry that has been drawn but not yet named or saved. */
interface PendingFeature {
  type: FeatureType;
  coordinates: Coordinate[];
  defaultName: string;
  summary: string;
}

function describePendingFeature(
  type: FeatureType,
  coordinates: Coordinate[],
): string {
  if (type === 'point') {
    return 'Posisi sudah ditandai di peta.';
  }
  if (type === 'polyline') {
    return `${coordinates.length} titik · panjang ${formatDistance(
      polylineLengthMeters(coordinates),
    )}`;
  }
  return `${coordinates.length} titik · luas ${formatArea(
    polygonAreaSquareMeters(coordinates),
  )} · keliling ${formatDistance(polygonPerimeterMeters(coordinates))}`;
}

/**
 * The responsive mapping workspace.
 *
 * Desktop/laptop: a persistent sidebar beside a full-height map.
 * Phone/tablet: map on top, docked sheet below; the drawing dock replaces the
 * sheet while a geometry is being created so the map gets maximum room.
 */
export function MapWorkspace({
  getDevicePosition,
}: {
  /**
   * Native bridge from `App.native.tsx`. When present, the device position is
   * read with expo-location in the native runtime instead of the WebView's
   * browser geolocation API. On the web this prop is omitted.
   */
  getDevicePosition?: DevicePositionGetter;
} = {}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const store = useFeatureStore();
  const mapRef = useRef<MapCanvasHandle>(null);

  const [mode, setMode] = useState<MapMode>('browse');
  const [draft, setDraft] = useState<DraftGeometry | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [composer, setComposer] = useState<PendingFeature | null>(null);
  const [activeView, setActiveView] = useState<WorkspaceView>(readInitialView);
  const [visibleCaseLayerIds, setVisibleCaseLayerIds] = useState<string[]>(() => [
    ...DEFAULT_VISIBLE_CASE_LAYERS,
  ]);
  const [selectedCase, setSelectedCase] =
    useState<CaseStudySelection | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [basemap, setBasemap] = useState<BasemapId>(readInitialBasemap);

  const busyRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialViewAppliedRef = useRef(false);

  const isDesktop = width >= layout.desktopBreakpoint;
  const isTablet = width >= layout.tabletBreakpoint;
  const isCaseView = activeView === 'case';
  const topInset = Math.max(insets.top, 6);
  const selectedFeature =
    store.features.find((feature) => feature.id === selectedId) ?? null;
  const hasError = Boolean(store.error);
  const drawMode = mode === 'browse' ? null : mode;
  const canFitAll =
    mode === 'browse' && (isCaseView || store.features.length > 0);
  const vertexCount =
    draft === null ? 0 : draft.type === 'point' ? 1 : draft.coordinates.length;
  const canUndo = drawMode !== null && vertexCount > 0;
  const canFinish =
    drawMode === null
      ? false
      : drawMode === 'point'
        ? vertexCount === 1
        : vertexCount >= FEATURE_TYPE_META[drawMode].minCoordinates;

  const sheetHeight = (() => {
    const preferred =
      height < 720
        ? Math.max(330, height * 0.52)
        : Math.max(392, height * 0.54);
    return Math.min(
      preferred,
      isTablet ? 520 : 486,
      Math.max(240, height - 150),
    );
  })();

  const dialogFeature =
    dialog?.kind === 'edit' || dialog?.kind === 'delete'
      ? store.features.find((feature) => feature.id === dialog.featureId) ??
        null
      : null;

  function showToast(message: string, tone: ToastTone = 'success') {
    setToast({ id: Date.now(), message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast(null);
    }, 2800);
  }

  function beginAction(): boolean {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    return true;
  }

  function endAction(): void {
    busyRef.current = false;
    setBusy(false);
  }

  // Clear toast timers on unmount.
  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  // If a selected object is deleted remotely, fall back to the list.
  useEffect(() => {
    if (store.loading) return;
    if (
      selectedId !== null &&
      !store.features.some((feature) => feature.id === selectedId)
    ) {
      setSelectedId(null);
    }
  }, [selectedId, store.features, store.loading]);

  // Close edit/delete dialogs if their target disappears remotely.
  useEffect(() => {
    if (
      (dialog?.kind === 'edit' || dialog?.kind === 'delete') &&
      dialogFeature === null &&
      !store.loading
    ) {
      setDialog(null);
    }
  }, [dialog, dialogFeature, store.loading]);

  // Reflect the active workspace in the URL so the case study can be shared.
  useEffect(() => {
    syncViewToUrl(activeView);
  }, [activeView]);

  // Apply a deep-linked case study once the Leaflet map is ready; entering it
  // later from the tab is handled directly in handleChangeView for an immediate
  // camera move (before React paints the polygons).
  useEffect(() => {
    if (!mapReady || initialViewAppliedRef.current) return;
    initialViewAppliedRef.current = true;
    if (activeView === 'case') {
      focusCaseStudyOverview();
    }
  }, [activeView, mapReady]);

  function handleMapPress(coordinate: Coordinate) {
    if (busyRef.current) return;

    if (mode === 'browse') {
      if (activeView === 'case') {
        if (selectedCase !== null) setSelectedCase(null);
      } else if (selectedId !== null) {
        setSelectedId(null);
      }
      return;
    }

    if (mode === 'point') {
      // Keep the tapped position as a draft pin; it is saved once the user
      // confirms the name/keterangan form.
      setDraft({ type: 'point', coordinate });
      return;
    }

    setDraft((current) => {
      const base =
        current && current.type === mode ? current.coordinates : [];
      if (
        base.length > 0 &&
        coordinatesEqual(base[base.length - 1], coordinate)
      ) {
        return current ?? { type: mode, coordinates: base };
      }
      return {
        type: mode,
        coordinates: [...base, coordinate],
      };
    });
  }

  function handleFeaturePress(id: string) {
    if (mode !== 'browse' || busyRef.current) return;
    if (activeView !== 'mine') {
      setSelectedCase(null);
      setActiveView('mine');
    }
    setSelectedId(id);
  }

  function handleSelectFromList(id: string) {
    if (mode !== 'browse' || busyRef.current) return;
    setSelectedCase(null);
    setSelectedId(id);
  }

  function handleChangeView(view: WorkspaceView) {
    if (
      view === activeView ||
      mode !== 'browse' ||
      busyRef.current
    ) {
      return;
    }
    setSelectedId(null);
    setSelectedCase(null);
    setActiveView(view);
    if (view === 'case') {
      focusCaseStudyOverview();
    } else {
      // Back to the editable workspace: frame the user's own objects, or the
      // original Yogyakarta view when they have none.
      mapRef.current?.fitAll(store.features);
    }
  }

  /**
   * Open on the heart of the regency at a zoom that keeps the small flood
   * fragments legible. The map's "fit all" control still fits the full extent.
   */
  function focusCaseStudyOverview() {
    mapRef.current?.focusOnCoordinate(
      getCaseStudyCenter(SUKOHARJO_FLOOD_CASE),
      isTablet ? 12 : 11,
    );
  }

  function handleCasePolygonPress(layerId: string, polygonId: string) {
    if (mode !== 'browse' || busyRef.current) return;
    setSelectedId(null);
    setSelectedCase({ layerId, polygonId });
    if (activeView !== 'case') setActiveView('case');
  }

  function handleToggleCaseLayer(layerId: string) {
    setVisibleCaseLayerIds((current) =>
      current.includes(layerId)
        ? current.filter((id) => id !== layerId)
        : [...current, layerId],
    );
    setSelectedCase((current) =>
      current?.layerId === layerId ? null : current,
    );
  }

  function handleClearCaseSelection() {
    setSelectedCase(null);
  }

  function handleFocusCasePolygon() {
    const target = getCaseStudyPolygon(SUKOHARJO_FLOOD_CASE, selectedCase);
    if (!target) return;
    mapRef.current?.focusOnCoordinate(
      getCaseStudyPolygonCenter(target.polygon),
      getCaseStudyPolygonFocusZoom(target.polygon),
    );
  }

  function handleStartMode(type: FeatureType) {
    if (store.loading || busyRef.current || mode !== 'browse') return;
    setSelectedId(null);
    setSelectedCase(null);
    setDraft(null);
    setComposer(null);
    setMode(type);
  }

  function handleUndo() {
    if (mode === 'browse' || busyRef.current) return;
    if (mode === 'point') {
      setDraft(null);
      return;
    }
    setDraft((current) => {
      if (!current || current.type === 'point' || current.type !== mode) {
        return current;
      }
      const remaining = current.coordinates.slice(0, -1);
      if (remaining.length === 0) return null;
      return { type: current.type, coordinates: remaining };
    });
  }

  function handleCancelMode() {
    if (mode === 'browse' || busyRef.current) return;
    const hadDraftVertices = vertexCount > 0;
    setMode('browse');
    setDraft(null);
    setComposer(null);
    if (hadDraftVertices) {
      showToast('Gambar dibatalkan. Belum ada yang disimpan.', 'info');
    }
  }

  function handleFinishMode() {
    if (mode === 'browse' || busyRef.current) return;
    const finishingMode = mode;

    let coordinates: Coordinate[];
    if (finishingMode === 'point') {
      if (!draft || draft.type !== 'point') return;
      coordinates = [draft.coordinate];
    } else {
      if (!draft || draft.type !== finishingMode) return;
      coordinates = draft.coordinates;
      if (
        coordinates.length <
        FEATURE_TYPE_META[finishingMode].minCoordinates
      ) {
        return;
      }
    }

    // The draft stays on the map behind the dialog, so closing the form
    // without saving drops the user right back into drawing.
    setComposer({
      type: finishingMode,
      coordinates,
      defaultName: getNextFeatureName(store.features, finishingMode),
      summary: describePendingFeature(finishingMode, coordinates),
    });
  }

  async function handleCreateSubmit(values: FeatureFormValues) {
    if (!composer) return;
    const pending = composer;
    if (!beginAction()) {
      throw new Error('Masih memproses tindakan lain. Coba lagi sebentar.');
    }
    try {
      const created = await store.createFeature(
        pending.type,
        pending.coordinates,
        { name: values.name, description: values.description },
      );
      setComposer(null);
      setMode('browse');
      setDraft(null);
      setSelectedId(created.id);
      showToast(
        `${FEATURE_TYPE_META[pending.type].label} “${created.name}” tersimpan`,
        'success',
      );
    } finally {
      // On failure the draft and the form stay open so the user can retry.
      endAction();
    }
  }

  function handleBackToList() {
    if (busyRef.current) return;
    setSelectedId(null);
  }

  function handleFocusSelected() {
    if (selectedFeature) mapRef.current?.focusOn(selectedFeature);
  }

  async function handleColorChange(color: FeatureColor) {
    if (!selectedFeature || selectedFeature.color === color) return;
    if (!beginAction()) return;
    try {
      await store.updateFeature(selectedFeature.id, { color });
    } catch {
      // Persistent error banner; selection remains unchanged.
    } finally {
      endAction();
    }
  }

  async function handleEditSubmit(values: FeatureFormValues) {
    if (!dialog || dialog.kind !== 'edit') return;
    if (!beginAction()) {
      throw new Error('Masih memproses tindakan lain. Coba lagi sebentar.');
    }
    try {
      const targetId = dialog.featureId;
      await store.updateFeature(targetId, {
        name: values.name,
        description: values.description,
      });
      showToast('Perubahan disimpan', 'success');
    } finally {
      endAction();
    }
  }

  async function handleDeleteConfirm() {
    if (!dialog || dialog.kind !== 'delete') return;
    if (!beginAction()) {
      throw new Error('Masih memproses tindakan lain. Coba lagi sebentar.');
    }
    try {
      const targetId = dialog.featureId;
      const targetName =
        store.features.find((feature) => feature.id === targetId)?.name ??
        'Objek';
      await store.deleteFeature(targetId);
      setSelectedId((current) => (current === targetId ? null : current));
      showToast(`“${targetName}” dihapus dari peta`, 'success');
    } finally {
      endAction();
    }
  }

  function handleZoomIn() {
    mapRef.current?.zoomIn();
  }

  function handleChangeBasemap(next: BasemapId) {
    setBasemap(next);
    try {
      window.localStorage.setItem(BASEMAP_STORAGE_KEY, next);
    } catch {
      // Storage unavailable: the switch still applies for this session.
    }
  }

  function handleZoomOut() {
    mapRef.current?.zoomOut();
  }

  function handleFitAll() {
    if (isCaseView) {
      mapRef.current?.fitAll([], CASE_STUDY_BOUNDS_COORDINATES);
      return;
    }
    if (store.features.length > 0) {
      mapRef.current?.fitAll(store.features);
    }
  }

  async function handleLocate() {
    if (locating) return;
    setLocating(true);
    try {
      if (getDevicePosition) {
        const result = await getDevicePosition();
        if (!result.ok) {
          showToast(
            result.reason === 'permission'
              ? 'Izin lokasi ditolak. Aktifkan izin lokasi untuk Expo Go di pengaturan perangkat.'
              : 'Lokasi tidak tersedia. Periksa izin lokasi atau koneksi internet.',
            result.reason === 'permission' ? 'info' : 'error',
          );
          return;
        }
        mapRef.current?.focusOnCoordinate(result.position, 16);
        showToast('Menampilkan lokasi Anda di peta', 'info');
        return;
      }
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        showToast(
          'Izin lokasi ditolak. Aktifkan izin lokasi di pengaturan browser.',
          'info',
        );
        return;
      }
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      mapRef.current?.focusOnCoordinate(
        {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        },
        16,
      );
      showToast('Menampilkan lokasi Anda di peta', 'info');
    } catch {
      showToast(
        'Lokasi tidak tersedia. Periksa izin lokasi atau koneksi internet.',
        'error',
      );
    } finally {
      setLocating(false);
    }
  }

  // Keyboard affordances for laptop users. Mobile relies on the draw dock.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (dialog !== null || composer !== null) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'Escape' && mode !== 'browse') {
        event.preventDefault();
        handleCancelMode();
        return;
      }
      if (event.key === 'Enter' && mode !== 'browse') {
        event.preventDefault();
        void handleFinishMode();
        return;
      }
      if (
        (event.key === 'z' || event.key === 'Z') &&
        (event.ctrlKey || event.metaKey) &&
        mode !== 'browse'
      ) {
        event.preventDefault();
        handleUndo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // Handlers intentionally close over the latest render; re-attaching on
    // mode/draft changes keeps Escape/Enter/Ctrl+Z in sync with the draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    dialog,
    mode,
    draft,
    busy,
    store.loading,
    store.features,
    composer,
  ]);

  const errorTop = isDesktop ? 86 : topInset + 70;
  const controlsTop = isDesktop ? 20 : topInset + 70;
  const edgeGutter = isDesktop ? 20 : isTablet ? 20 : 12;
  const toastTop = isDesktop ? 86 : topInset + 70;

  const storageProps = {
    storageMode: store.storageMode,
    connected: store.connected,
    projectId: store.storageInfo.projectId ?? null,
    hasError,
  };

  const mapCanvas = (
    <MapCanvas
      ref={mapRef}
      features={store.features}
      selectedId={selectedId}
      mode={mode}
      draft={draft}
      basemap={basemap}
      caseStudy={isCaseView ? SUKOHARJO_FLOOD_CASE : null}
      visibleCaseLayerIds={visibleCaseLayerIds}
      selectedCase={isCaseView ? selectedCase : null}
      onCasePolygonPress={handleCasePolygonPress}
      onMapPress={handleMapPress}
      onFeaturePress={handleFeaturePress}
      onMapReady={() => setMapReady(true)}
    />
  );

  return (
    <View style={styles.app} testID="workspace">
      {isDesktop ? (
        <View style={styles.desktopRow}>
          <Sidebar
            features={store.features}
            loading={store.loading}
            selectedFeature={selectedFeature}
            mode={mode}
            busy={busy}
            storageMode={store.storageMode}
            connected={store.connected}
            projectId={store.storageInfo.projectId ?? null}
            hasError={hasError}
            activeView={activeView}
            onChangeView={handleChangeView}
            caseStudy={SUKOHARJO_FLOOD_CASE}
            visibleCaseLayerIds={visibleCaseLayerIds}
            onToggleCaseLayer={handleToggleCaseLayer}
            selectedCase={selectedCase}
            onClearCaseSelection={handleClearCaseSelection}
            onFocusCasePolygon={handleFocusCasePolygon}
            onCreate={handleStartMode}
            onSelectFeature={handleSelectFromList}
            onBack={handleBackToList}
            onEdit={(focus) => {
              if (selectedFeature) {
                setDialog({
                  kind: 'edit',
                  featureId: selectedFeature.id,
                  focus,
                });
              }
            }}
            onDelete={() => {
              if (selectedFeature) {
                setDialog({ kind: 'delete', featureId: selectedFeature.id });
              }
            }}
            onFocus={handleFocusSelected}
            onColorChange={(color) => {
              void handleColorChange(color);
            }}
            onOpenStatus={() => setDialog({ kind: 'storageStatus' })}
          />

          <View style={styles.mapArea}>
            <View style={styles.mapLayer}>{mapCanvas}</View>
            <WorkspaceChip
              title={
                isCaseView ? SUKOHARJO_FLOOD_CASE.title : DEFAULT_MAP_TITLE
              }
              areaLabel={
                isCaseView ? SUKOHARJO_FLOOD_CASE.areaLabel : undefined
              }
            />
            <View style={[styles.controls, { top: controlsTop, right: edgeGutter }]}>
              <MapControls
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onLocate={() => {
                  void handleLocate();
                }}
                onFitAll={handleFitAll}
                locating={locating}
                canFitAll={canFitAll}
              />
            </View>
            {drawMode === null ? (
              <View
                style={[
                  styles.appearance,
                  { right: edgeGutter, bottom: 16 },
                ]}
              >
                <MapAppearanceMenu
                  basemap={basemap}
                  onChangeBasemap={handleChangeBasemap}
                />
              </View>
            ) : null}

            {drawMode ? (
              <DrawDock
                variant="floating"
                mode={drawMode}
                vertexCount={vertexCount}
                canUndo={canUndo}
                canFinish={canFinish}
                busy={busy}
                onUndo={handleUndo}
                onCancel={handleCancelMode}
                onFinish={() => {
                  void handleFinishMode();
                }}
              />
            ) : null}

            {store.error ? (
              <View
                pointerEvents="box-none"
                style={[
                  styles.errorOverlay,
                  { top: errorTop, left: edgeGutter, right: edgeGutter },
                ]}
              >
                <View style={styles.errorInner}>
                  <ErrorBanner
                    message={store.error}
                    onDismiss={store.clearError}
                  />
                </View>
              </View>
            ) : null}

            <Toast toast={toast} style={{ top: toastTop, left: 16, right: 16 }} />
          </View>
        </View>
      ) : (
        <>
          <View style={styles.mapArea}>
            <View style={styles.mapLayer}>{mapCanvas}</View>
            <TopBar
              isTablet={isTablet}
              storageMode={store.storageMode}
              connected={store.connected}
              hasError={hasError}
              projectId={store.storageInfo.projectId ?? null}
              mapTitle={
                isCaseView ? SUKOHARJO_FLOOD_CASE.title : DEFAULT_MAP_TITLE
              }
              onOpenStatus={() => setDialog({ kind: 'storageStatus' })}
            />
            <View style={[styles.controls, { top: controlsTop, right: edgeGutter }]}>
              <MapControls
                onZoomIn={handleZoomIn}
                onZoomOut={handleZoomOut}
                onLocate={() => {
                  void handleLocate();
                }}
                onFitAll={handleFitAll}
                locating={locating}
                canFitAll={canFitAll}
              />
            </View>
            {drawMode === null ? (
              <View
                style={[
                  styles.appearance,
                  { right: edgeGutter, bottom: 16 },
                ]}
              >
                <MapAppearanceMenu
                  basemap={basemap}
                  onChangeBasemap={handleChangeBasemap}
                />
              </View>
            ) : null}

            {store.error ? (
              <View
                pointerEvents="box-none"
                style={[
                  styles.errorOverlay,
                  { top: errorTop, left: edgeGutter, right: edgeGutter },
                ]}
              >
                <View style={styles.errorInner}>
                  <ErrorBanner
                    message={store.error}
                    onDismiss={store.clearError}
                  />
                </View>
              </View>
            ) : null}

            <Toast toast={toast} style={{ top: toastTop, left: 16, right: 16 }} />
          </View>

          {drawMode ? (
            <DrawDock
              variant="docked"
              mode={drawMode}
              vertexCount={vertexCount}
              canUndo={canUndo}
              canFinish={canFinish}
              busy={busy}
              bottomInset={insets.bottom}
              onUndo={handleUndo}
              onCancel={handleCancelMode}
              onFinish={() => {
                void handleFinishMode();
              }}
            />
          ) : (
            <BottomSheet
              height={sheetHeight}
              isTablet={isTablet}
              features={store.features}
              loading={store.loading}
              selectedFeature={selectedFeature}
              mode={mode}
              busy={busy}
              storageMode={store.storageMode}
              connected={store.connected}
              activeView={activeView}
              onChangeView={handleChangeView}
              caseStudy={SUKOHARJO_FLOOD_CASE}
              visibleCaseLayerIds={visibleCaseLayerIds}
              onToggleCaseLayer={handleToggleCaseLayer}
              selectedCase={selectedCase}
              onClearCaseSelection={handleClearCaseSelection}
              onFocusCasePolygon={handleFocusCasePolygon}
              onCreate={handleStartMode}
              onSelectFeature={handleSelectFromList}
              onBack={handleBackToList}
              onEdit={(focus) => {
                if (selectedFeature) {
                  setDialog({
                    kind: 'edit',
                    featureId: selectedFeature.id,
                    focus,
                  });
                }
              }}
              onDelete={() => {
                if (selectedFeature) {
                  setDialog({ kind: 'delete', featureId: selectedFeature.id });
                }
              }}
              onFocus={handleFocusSelected}
              onColorChange={(color) => {
                void handleColorChange(color);
              }}
            />
          )}
        </>
      )}

      {dialog?.kind === 'storageStatus' ? (
        <StorageStatusDialog
          {...storageProps}
          errorMessage={store.error}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {composer ? (
        <FeatureFormDialog
          mode="create"
          type={composer.type}
          initialName={composer.defaultName}
          summary={composer.summary}
          onClose={() => setComposer(null)}
          onSubmit={handleCreateSubmit}
        />
      ) : null}
      {dialog?.kind === 'edit' && dialogFeature ? (
        <FeatureFormDialog
          mode="edit"
          type={dialogFeature.type}
          initialName={dialogFeature.name}
          initialDescription={dialogFeature.description ?? ''}
          initialFocus={dialog.focus}
          onClose={() => setDialog(null)}
          onSubmit={handleEditSubmit}
        />
      ) : null}
      {dialog?.kind === 'delete' && dialogFeature ? (
        <ConfirmDialog
          feature={dialogFeature}
          onClose={() => setDialog(null)}
          onConfirm={handleDeleteConfirm}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  app: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: colors.canvas,
  },
  desktopRow: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  mapArea: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    position: 'relative',
    backgroundColor: colors.mapBackground,
    overflow: 'hidden',
  },
  mapLayer: {
    flex: 1,
    minHeight: 0,
    zIndex: 0,
  },
  controls: {
    position: 'absolute',
    zIndex: 25,
  },
  appearance: {
    position: 'absolute',
    zIndex: 25,
  },
  errorOverlay: {
    position: 'absolute',
    zIndex: 45,
    alignItems: 'center',
  },
  errorInner: {
    width: '100%',
    maxWidth: 560,
  },
});
