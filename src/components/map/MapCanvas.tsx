import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import L from 'leaflet';

// Leaflet's structural CSS first, then PetaKerja's scoped overrides.
import 'leaflet/dist/leaflet.css';
import './leaflet.css';

import { DEFAULT_BASEMAP_ID, getBasemap, mapConfig } from '../../config/map';
import {
  FEATURE_COLORS,
  type Coordinate,
  type MapFeature,
} from '../../domain/feature';
import {
  getCaseStudyPolygonName,
  type CaseStudyDataset,
  type CaseStudyLatLng,
  type CaseStudySelection,
} from '../../domain/caseStudy';
import {
  createDraftHandleIcon,
  createGhostHandleIcon,
  createPinIcon,
  getDraftColorHex,
  getSelectLabel,
  resolveFeatureColor,
} from './mapVisuals';
import type {
  DraftGeometry,
  MapCanvasHandle,
  MapCanvasProps,
  MapMode,
} from './types';
import { colors } from '../../theme/tokens';

/** Cream casing/handle tones read on both the street map and satellite imagery. */
const CASING_COLOR = '#FFFDF7';
const HANDLE_FILL = '#FFFDF7';

/**
 * Camera reserves. The map is never underneath the sheet/sidebar, but chrome
 * floats over the top of the map (brand/status bar ~64px, desktop chip, map
 * controls, bottom-left attribution). `pinHeadroom` is added to the top when
 * the fitted set contains pins: fitBounds works on coordinates, while a pin
 * glyph extends ~50px above its anchor, so without it the top of a pin could
 * tuck under the status bar.
 */
const CAMERA = {
  paddingLeft: 56,
  paddingTop: 88,
  paddingRight: 68,
  paddingBottom: 56,
  // Pin glyphs extend up to 57px above their coordinate (selected pin). With
  // top=88, adding 46 keeps even a selected pin's head below the desktop chip
  // (bottom ~76px) and the mobile top bar (bottom ~66px).
  pinHeadroom: 46,
  fitAllMaxZoom: 16,
  focusMaxZoom: 16,
  singleZoom: 16,
  duration: 0.65,
  zoomStepDuration: 0.28,
} as const;

/**
 * Dedicated panes make layer ordering deterministic even as overlays are
 * rebuilt: casings < fills/strokes < hit targets < selected handles < draft <
 * hover preview. Leaflet's default marker/tooltip/popup panes (600+) stay on
 * top; pins use zIndexOffset inside the marker pane.
 */
const PANES = {
  caseVectors: { name: 'pk-case-vectors-pane', zIndex: 400 },
  casing: { name: 'pk-casing-pane', zIndex: 405 },
  vector: { name: 'pk-vector-pane', zIndex: 410 },
  hit: { name: 'pk-hit-pane', zIndex: 415 },
  handle: { name: 'pk-handle-pane', zIndex: 420 },
  draft: { name: 'pk-draft-pane', zIndex: 425 },
  preview: { name: 'pk-draft-preview-pane', zIndex: 430 },
  previewCursor: { name: 'pk-draft-cursor-pane', zIndex: 435 },
} as const;

type PaneKey = keyof typeof PANES;

/** Stable empty default so the layer-sync effect is not retriggered each render. */
const NO_CASE_LAYERS: readonly string[] = [];

/** How near a tap/click must be to a flood polygon to select it. */
const CASE_STUDY_PICK_RADIUS_PX = 18;

interface PreviewLayers {
  line: L.Polyline;
  closing: L.Polyline | null;
  cursor: L.CircleMarker;
  ghost: L.Marker;
  first: [number, number];
  last: [number, number];
}

// ---------------------------------------------------------------------------
// Pure helpers (no DOM access at module scope)
// ---------------------------------------------------------------------------

function isValidCoordinate(value: unknown): value is Coordinate {
  if (!value || typeof value !== 'object') return false;
  const { latitude, longitude } = value as Partial<Coordinate>;
  return (
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/** Valid, renderable coordinates of a feature (defensive against bad data). */
function getRenderableCoordinates(feature: MapFeature): Coordinate[] {
  if (!feature) return [];
  if (feature.type === 'point') {
    return isValidCoordinate(feature.coordinate) ? [feature.coordinate] : [];
  }
  return Array.isArray(feature.coordinates)
    ? feature.coordinates.filter(isValidCoordinate)
    : [];
}

/** Stable content key so parent re-renders with a fresh array don't rebuild. */
function buildFeatureSignature(features: MapFeature[]): string {
  if (!Array.isArray(features) || features.length === 0) return '';
  return features
    .map((feature) => {
      const coordinates = getRenderableCoordinates(feature)
        .map((coordinate) => `${coordinate.latitude},${coordinate.longitude}`)
        .join(';');
      return `${feature.id}|${feature.type}|${feature.color}|${feature.name}|${coordinates}`;
    })
    .join('||');
}

function buildDraftSignature(draft: DraftGeometry | null): string {
  if (!draft) return '';
  if (draft.type === 'point') {
    const coordinate = draft.coordinate;
    return isValidCoordinate(coordinate)
      ? `point|${coordinate.latitude},${coordinate.longitude}`
      : 'point|invalid';
  }
  if (!Array.isArray(draft.coordinates)) return '';
  const coordinates = draft.coordinates
    .filter(isValidCoordinate)
    .map((coordinate) => `${coordinate.latitude},${coordinate.longitude}`)
    .join(';');
  return `${draft.type}|${coordinates}`;
}

function dedupeCoordinates(coordinates: Coordinate[]): Coordinate[] {
  const seen = new Set<string>();
  const unique: Coordinate[] = [];
  for (const coordinate of coordinates) {
    const key = `${coordinate.latitude.toFixed(7)},${coordinate.longitude.toFixed(7)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(coordinate);
  }
  return unique;
}

function boundsForCoordinates(coordinates: Coordinate[]): L.LatLngBounds {
  return L.latLngBounds(
    coordinates.map(
      (coordinate) => [coordinate.latitude, coordinate.longitude] as [number, number],
    ),
  );
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Camera padding: asymmetric to keep clear of the top chrome / map controls and
 * the bottom-left attribution. Only shrinks on unusually tiny containers.
 */
function computeBoundsPadding(map: L.Map, includePinHeadroom: boolean) {
  const size = map.getSize();
  const top = CAMERA.paddingTop + (includePinHeadroom ? CAMERA.pinHeadroom : 0);
  const horizontal = CAMERA.paddingLeft + CAMERA.paddingRight;
  const vertical = top + CAMERA.paddingBottom;
  const scale = Math.min(
    1,
    Math.max(0.6, Math.min((size.x - 40) / horizontal, (size.y - 40) / vertical)),
  );
  return {
    paddingTopLeft: [
      Math.round(CAMERA.paddingLeft * scale),
      Math.round(top * scale),
    ] as [number, number],
    paddingBottomRight: [
      Math.round(CAMERA.paddingRight * scale),
      Math.round(CAMERA.paddingBottom * scale),
    ] as [number, number],
  };
}

/**
 * Stops a feature press from bubbling to the map. Leaflet's own event object
 * doesn't implement stopPropagation, so we flag the native event (`_stopped`),
 * which Map._fireDOMEvent checks before continuing its target loop.
 */
function stopLeafletPropagation(event: L.LeafletEvent): void {
  const original = (event as L.LeafletMouseEvent).originalEvent as
    | (Event & { _stopped?: boolean })
    | undefined;
  if (!original) return;
  original._stopped = true;
  if (typeof original.stopPropagation === 'function') {
    original.stopPropagation();
  }
}

interface ProjectedPoint {
  x: number;
  y: number;
}

function projectedPointInRing(
  point: ProjectedPoint,
  ring: readonly ProjectedPoint[],
): boolean {
  let inside = false;
  for (
    let index = 0, previous = ring.length - 1;
    index < ring.length;
    previous = index, index += 1
  ) {
    const a = ring[index];
    const b = ring[previous];
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

function squaredDistanceToSegment(
  point: ProjectedPoint,
  a: ProjectedPoint,
  b: ProjectedPoint,
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return (point.x - a.x) ** 2 + (point.y - a.y) ** 2;
  }
  const t = Math.max(
    0,
    Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared),
  );
  const nearestX = a.x + t * dx;
  const nearestY = a.y + t * dy;
  return (point.x - nearestX) ** 2 + (point.y - nearestY) ** 2;
}

interface CasePickCandidate {
  selection: CaseStudySelection;
  areaHa: number;
  order: number;
  distanceSquared: number;
}

/**
 * Custom pick for the read-only case-study polygons.
 *
 * Separate Leaflet hit paths overlap heavily when flood fragments are only a
 * few pixels wide, so whichever path happens to be painted last steals most
 * taps. Instead, resolve the tap in screen space: a polygon containing the
 * point wins (the smallest one when affected land-use layers overlap), or the
 * nearest polygon boundary within 18 px. All visible polygons stay selectable,
 * including the small ones at the regency overview.
 */
function pickCaseStudyPolygonAtPoint(
  map: L.Map,
  dataset: CaseStudyDataset,
  visibleLayerIds: readonly string[],
  point: L.Point,
): CaseStudySelection | null {
  const visible = new Set(visibleLayerIds);
  const toleranceSquared = CASE_STUDY_PICK_RADIUS_PX ** 2;
  const tap: ProjectedPoint = { x: point.x, y: point.y };
  let bestInside: CasePickCandidate | null = null;
  let bestNear: CasePickCandidate | null = null;
  let order = 0;

  for (const layer of dataset.layers) {
    if (!visible.has(layer.id)) continue;
    for (const polygon of layer.polygons) {
      order += 1;
      const projectedRings = polygon.rings.map((ring) =>
        ring.map(([latitude, longitude]) => {
          const projected = map.latLngToContainerPoint([latitude, longitude]);
          return { x: projected.x, y: projected.y };
        }),
      );
      const outer = projectedRings[0];
      if (outer.length === 0) continue;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const vertex of outer) {
        minX = Math.min(minX, vertex.x);
        maxX = Math.max(maxX, vertex.x);
        minY = Math.min(minY, vertex.y);
        maxY = Math.max(maxY, vertex.y);
      }
      if (
        tap.x < minX - CASE_STUDY_PICK_RADIUS_PX ||
        tap.x > maxX + CASE_STUDY_PICK_RADIUS_PX ||
        tap.y < minY - CASE_STUDY_PICK_RADIUS_PX ||
        tap.y > maxY + CASE_STUDY_PICK_RADIUS_PX
      ) {
        continue;
      }

      // Even-odd across outer + holes matches the SVG fill rule used above.
      let inside = projectedPointInRing(tap, outer);
      if (inside) {
        for (let holeIndex = 1; holeIndex < projectedRings.length; holeIndex += 1) {
          if (projectedPointInRing(tap, projectedRings[holeIndex])) {
            inside = false;
            break;
          }
        }
      }

      let distanceSquared = Infinity;
      if (!inside) {
        for (const ring of projectedRings) {
          for (let index = 1; index < ring.length; index += 1) {
            distanceSquared = Math.min(
              distanceSquared,
              squaredDistanceToSegment(tap, ring[index - 1], ring[index]),
            );
          }
        }
        if (distanceSquared > toleranceSquared) continue;
      }

      const candidate: CasePickCandidate = {
        selection: { layerId: layer.id, polygonId: polygon.id },
        areaHa: polygon.areaHa,
        order,
        distanceSquared: inside ? 0 : distanceSquared,
      };
      if (inside) {
        if (
          bestInside === null ||
          candidate.areaHa < bestInside.areaHa ||
          (candidate.areaHa === bestInside.areaHa &&
            candidate.order > bestInside.order)
        ) {
          bestInside = candidate;
        }
      } else if (
        bestNear === null ||
        candidate.distanceSquared < bestNear.distanceSquared ||
        (candidate.distanceSquared === bestNear.distanceSquared &&
          candidate.areaHa < bestNear.areaHa)
      ) {
        bestNear = candidate;
      }
    }
  }

  return (bestInside ?? bestNear)?.selection ?? null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * PetaKerja's Leaflet map surface (web).
 *
 * The map is created exactly once per mount. All prop-driven content lives in
 * layers that are rebuilt in dedicated panes, so overlays can change without
 * resetting the camera. Event handlers read the latest props from refs.
 */
export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(
  function MapCanvas(
    {
      features,
      selectedId,
      mode,
      draft,
      basemap = DEFAULT_BASEMAP_ID,
      caseStudy = null,
      visibleCaseLayerIds = NO_CASE_LAYERS,
      selectedCase = null,
      onCasePolygonPress,
      onMapPress,
      onFeaturePress,
      onMapReady,
    },
    ref,
  ) {
    const containerRef = useRef<React.ComponentRef<typeof View> | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const featureGroupRef = useRef<L.LayerGroup | null>(null);
    const draftGroupRef = useRef<L.LayerGroup | null>(null);
    const previewGroupRef = useRef<L.LayerGroup | null>(null);
    const caseStudyGroupRef = useRef<L.LayerGroup | null>(null);
    const previewLayersRef = useRef<PreviewLayers | null>(null);
    const previewVisibleRef = useRef(false);
    const overlayCleanupRef = useRef<Array<() => void>>([]);
    const readyNotifiedRef = useRef(false);
    const isDraggingRef = useRef(false);
    const lastTouchAtRef = useRef(0);

    // Latest props for handlers that outlive a render (map events, layer
    // clicks). Declared before the init effect so it's fresh by the time
    // onMapReady can fire.
    const latestCallbacksRef = useRef({
      onMapPress,
      onFeaturePress,
      onCasePolygonPress,
      onMapReady,
    });
    useEffect(() => {
      latestCallbacksRef.current = {
        onMapPress,
        onFeaturePress,
        onCasePolygonPress,
        onMapReady,
      };
    });

    const latestStateRef = useRef({
      features,
      selectedId,
      mode,
      draft,
      caseStudy,
      visibleCaseLayerIds,
    });
    useEffect(() => {
      latestStateRef.current = {
        features,
        selectedId,
        mode,
        draft,
        caseStudy,
        visibleCaseLayerIds,
      };
    });

    const getContainer = useCallback((): HTMLElement | null => {
      if (typeof document === 'undefined') return null;
      const node = containerRef.current as unknown as Node | null;
      return node && node.nodeType === 1 ? (node as HTMLElement) : null;
    }, []);

    // Root class + mode flags. A layout effect avoids a flash of unstyled map
    // and runs before Leaflet adds its own classes to the same element.
    useLayoutEffect(() => {
      const container = getContainer();
      if (!container) return;
      container.classList.add('pk-map');
      container.classList.toggle('pk-map--browse', mode === 'browse');
      container.classList.toggle('pk-map--drawing', mode !== 'browse');
      container.setAttribute('data-mode', mode);
      // Set here (before the tile layer exists) so the theme's basemap filter
      // is already in place for the very first tile paint.
      container.setAttribute('data-basemap', basemap);
    }, [getContainer, mode, basemap]);

    const hidePreview = useCallback(() => {
      previewGroupRef.current?.clearLayers();
      previewVisibleRef.current = false;
    }, []);

    const showPreviewAt = useCallback((latlng: L.LatLng) => {
      const map = mapRef.current;
      const group = previewGroupRef.current;
      const layers = previewLayersRef.current;
      if (!map || !group || !layers) return;

      layers.line.setLatLngs([layers.last, latlng]);
      if (!group.hasLayer(layers.line)) group.addLayer(layers.line);

      if (layers.closing) {
        const firstPoint = map.latLngToContainerPoint(layers.first);
        const cursorPoint = map.latLngToContainerPoint(latlng);
        if (firstPoint.distanceTo(cursorPoint) > 9) {
          layers.closing.setLatLngs([latlng, layers.first]);
          if (!group.hasLayer(layers.closing)) group.addLayer(layers.closing);
        } else if (group.hasLayer(layers.closing)) {
          group.removeLayer(layers.closing);
        }
      }

      layers.cursor.setLatLng(latlng);
      if (!group.hasLayer(layers.cursor)) group.addLayer(layers.cursor);

      layers.ghost.setLatLng(latlng);
      if (!group.hasLayer(layers.ghost)) group.addLayer(layers.ghost);

      previewVisibleRef.current = true;
    }, []);

    // -----------------------------------------------------------------------
    // Leaflet lifecycle: create once, clean up completely.
    // -----------------------------------------------------------------------
    useEffect(() => {
      const container = getContainer();
      if (!container || typeof window === 'undefined') return;

      // Recover from an interrupted previous mount (HMR / strict remount): a
      // stale `_leaflet_id` makes Leaflet throw "already initialized".
      const staleContainer = container as HTMLElement & { _leaflet_id?: number };
      if (staleContainer._leaflet_id !== undefined) {
        container.replaceChildren();
        delete staleContainer._leaflet_id;
      }

      let map: L.Map;
      try {
        map = L.map(container, {
          center: [mapConfig.initialCenter.latitude, mapConfig.initialCenter.longitude],
          zoom: mapConfig.initialZoom,
          minZoom: mapConfig.minZoom,
          maxZoom: mapConfig.maxZoom,
          zoomControl: false,
          attributionControl: false,
          preferCanvas: false,
          fadeAnimation: true,
          markerZoomAnimation: true,
          zoomSnap: 1,
          zoomDelta: 1,
          wheelPxPerZoomLevel: 80,
          keyboard: true,
        });
      } catch (error) {
        // A broken map should not take the whole workspace down. The parent
        // keeps its loading state; HMR/remount can retry initialisation.
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[MapCanvas] Unable to initialise Leaflet.', error);
        }
        return;
      }

      mapRef.current = map;

      if (latestStateRef.current.mode !== 'browse') {
        map.doubleClickZoom?.disable();
      }

      // Custom panes (deterministic cartographic layering).
      for (const key of Object.keys(PANES) as PaneKey[]) {
        const pane = PANES[key];
        const element = map.createPane(pane.name);
        element.style.zIndex = String(pane.zIndex);
        element.classList.add('pk-pane', `pk-pane--${key}`);
      }

      L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);

      featureGroupRef.current = L.layerGroup().addTo(map);
      caseStudyGroupRef.current = L.layerGroup().addTo(map);
      draftGroupRef.current = L.layerGroup().addTo(map);
      previewGroupRef.current = L.layerGroup().addTo(map);

      const syncZoomAttribute = () => {
        container.setAttribute('data-zoom', String(map.getZoom()));
      };
      syncZoomAttribute();

      // --- Map events ------------------------------------------------------
      const handleMapClick = (event: L.LeafletMouseEvent) => {
        const original = event.originalEvent as
          | (MouseEvent & { _stopped?: boolean })
          | undefined;
        if (original?._stopped) return;
        const { lat, lng } = event.latlng;
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        hidePreview();
        const current = latestStateRef.current;
        if (current.caseStudy && current.mode === 'browse') {
          const picked = pickCaseStudyPolygonAtPoint(
            map,
            current.caseStudy,
            current.visibleCaseLayerIds,
            event.containerPoint,
          );
          if (picked) {
            latestCallbacksRef.current.onCasePolygonPress?.(
              picked.layerId,
              picked.polygonId,
            );
            return;
          }
        }
        latestCallbacksRef.current.onMapPress({ latitude: lat, longitude: lng });
      };

      const handleMapMouseMove = (event: L.LeafletMouseEvent) => {
        if (isDraggingRef.current) return;
        if (!previewLayersRef.current) {
          if (previewVisibleRef.current) hidePreview();
          return;
        }
        const original = event.originalEvent as
          | (PointerEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } })
          | undefined;
        // Only a real mouse gets the hover preview. Touch/pen taps never
        // depend on hover; synthetic mouse events after a touch are ignored.
        if (original?.pointerType && original.pointerType !== 'mouse') {
          hidePreview();
          return;
        }
        if (original?.sourceCapabilities?.firesTouchEvents) {
          hidePreview();
          return;
        }
        if (Date.now() - lastTouchAtRef.current < 900) {
          hidePreview();
          return;
        }
        showPreviewAt(event.latlng);
      };

      const handleMouseOut = () => hidePreview();
      const handleDragStart = () => {
        isDraggingRef.current = true;
        hidePreview();
      };
      const handleDragEnd = () => {
        isDraggingRef.current = false;
      };
      const handleZoomStart = () => hidePreview();

      map.on('click', handleMapClick);
      map.on('mousemove', handleMapMouseMove);
      map.on('mouseout', handleMouseOut);
      map.on('dragstart', handleDragStart);
      map.on('dragend', handleDragEnd);
      map.on('zoomstart', handleZoomStart);
      map.on('zoomend', syncZoomAttribute);

      // Touch pointers hide any lingering preview and mark the interaction so
      // compatibility mouse events can't re-open it.
      const handlePointerDown = (event: PointerEvent) => {
        if (event.pointerType && event.pointerType !== 'mouse') {
          lastTouchAtRef.current = Date.now();
          hidePreview();
        }
      };
      const handleTouchStart = () => {
        lastTouchAtRef.current = Date.now();
        hidePreview();
      };
      container.addEventListener('pointerdown', handlePointerDown, { passive: true });
      container.addEventListener('touchstart', handleTouchStart, { passive: true });
      container.addEventListener('mouseleave', hidePreview);

      // --- Layout invalidation --------------------------------------------
      let resizeFrame = 0;
      const invalidateSoon = () => {
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          if (mapRef.current !== map) return;
          const size = map.getSize();
          if (size.x > 0 && size.y > 0) {
            map.invalidateSize({ animate: false, pan: false });
          }
        });
      };

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(invalidateSoon);
        resizeObserver.observe(container);
      }
      window.addEventListener('resize', invalidateSoon);
      window.addEventListener('orientationchange', invalidateSoon);
      const visualViewport = window.visualViewport;
      visualViewport?.addEventListener('resize', invalidateSoon);
      // One deferred pass catches flex layouts that settle after mount.
      invalidateSoon();

      // --- Ready notification (once per component instance) ----------------
      if (!readyNotifiedRef.current) {
        map.whenReady(() => {
          if (mapRef.current !== map || readyNotifiedRef.current) return;
          readyNotifiedRef.current = true;
          latestCallbacksRef.current.onMapReady?.();
        });
      }

      return () => {
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        resizeObserver?.disconnect();
        window.removeEventListener('resize', invalidateSoon);
        window.removeEventListener('orientationchange', invalidateSoon);
        visualViewport?.removeEventListener('resize', invalidateSoon);
        container.removeEventListener('pointerdown', handlePointerDown);
        container.removeEventListener('touchstart', handleTouchStart);
        container.removeEventListener('mouseleave', hidePreview);

        isDraggingRef.current = false;
        lastTouchAtRef.current = 0;

        for (const cleanup of overlayCleanupRef.current) cleanup();
        overlayCleanupRef.current = [];
        previewLayersRef.current = null;
        previewVisibleRef.current = false;

        previewGroupRef.current?.clearLayers();
        draftGroupRef.current?.clearLayers();
        featureGroupRef.current?.clearLayers();
        caseStudyGroupRef.current?.clearLayers();
        previewGroupRef.current = null;
        draftGroupRef.current = null;
        featureGroupRef.current = null;
        caseStudyGroupRef.current = null;

        map.off();
        map.remove();
        if (mapRef.current === map) mapRef.current = null;
      };
    }, [getContainer, hidePreview, showPreviewAt]);

    // -----------------------------------------------------------------------
    // Basemap tile layer (OpenStreetMap streets / Esri satellite imagery).
    //
    // Kept separate from the one-time map lifecycle so switching basemaps
    // swaps only the tiles: camera position, overlays, selection and event
    // handlers all survive. Leaflet's attribution control updates itself when
    // the old layer is removed and the new one is added.
    // -----------------------------------------------------------------------
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      const definition = getBasemap(basemap);
      const layer = L.tileLayer(definition.tileUrl, {
        attribution: definition.attribution,
        minZoom: mapConfig.minZoom,
        maxZoom: mapConfig.maxZoom,
        detectRetina: definition.detectRetina,
        className: `pk-basemap-tiles pk-basemap-tiles--${definition.id}`,
      });
      layer.addTo(map);
      return () => {
        if (map.hasLayer(layer)) map.removeLayer(layer);
      };
    }, [basemap]);

    // Keep double-click zoom out of the way while drawing (a double tap should
    // never zoom the canvas while placing vertices).
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      if (mode === 'browse') {
        map.doubleClickZoom?.enable();
      } else {
        map.doubleClickZoom?.disable();
      }
    }, [mode]);

    // -----------------------------------------------------------------------
    // Saved features (rebuilt on content / selection / mode change only).
    // -----------------------------------------------------------------------
    const featureSignature = useMemo(() => buildFeatureSignature(features), [features]);

    useEffect(() => {
      const map = mapRef.current;
      const group = featureGroupRef.current;
      const container = getContainer();
      if (container) {
        container.setAttribute('data-feature-count', String(features.length));
        container.setAttribute('data-selected-id', selectedId ?? '');
      }
      if (!map || !group) return;

      for (const cleanup of overlayCleanupRef.current) cleanup();
      overlayCleanupRef.current = [];
      group.clearLayers();

      const browse = mode === 'browse';
      // Selected feature is added last so it paints above its neighbours in
      // every pane (the sort is stable for coincident selections/orders).
      const ordered = [...features].sort(
        (a, b) => Number(a.id === selectedId) - Number(b.id === selectedId),
      );

      for (const feature of ordered) {
        const selected = feature.id === selectedId;
        const coordinates = getRenderableCoordinates(feature);
        if (coordinates.length === 0) continue;
        const color = resolveFeatureColor(feature);

        // ---- Points -------------------------------------------------------
        if (feature.type === 'point') {
          const coordinate = coordinates[0];
          const marker = L.marker([coordinate.latitude, coordinate.longitude], {
            icon: createPinIcon(feature, selected, browse),
            title: feature.name,
            alt: feature.name,
            interactive: browse,
            keyboard: false,
            bubblingMouseEvents: false,
            riseOnHover: false,
            zIndexOffset: selected ? 1000 : 0,
          });
          marker.addTo(group);

          const iconElement = marker.getElement();
          if (iconElement) {
            iconElement.setAttribute('data-feature-id', feature.id);
            iconElement.setAttribute('data-feature-type', 'point');
            if (selected) iconElement.setAttribute('data-selected', 'true');

            if (browse) {
              const button = iconElement.querySelector<HTMLElement>('.pk-pin__button');
              if (button) {
                button.tabIndex = 0;
                button.setAttribute('aria-label', getSelectLabel(feature.name));
                button.setAttribute('aria-pressed', selected ? 'true' : 'false');
              }
            }
          }

          if (browse) {
            marker.on('click', (event: L.LeafletEvent) => {
              stopLeafletPropagation(event);
              if (latestStateRef.current.mode !== 'browse') return;
              latestCallbacksRef.current.onFeaturePress(feature.id);
            });
          }
          continue;
        }

        // ---- Polylines & polygons ----------------------------------------
        if (coordinates.length < 2) continue;
        const latlngs = coordinates.map(
          (coordinate) => [coordinate.latitude, coordinate.longitude] as [number, number],
        );
        const isPolygon = feature.type === 'polygon';
        const casingWeight = selected ? (isPolygon ? 10 : 11) : isPolygon ? 7.5 : 8;
        const mainWeight = selected ? (isPolygon ? 3.6 : 6.4) : isPolygon ? 2.6 : 4.2;
        const fillOpacity = selected ? 0.3 : 0.17;

        // Soft coloured halo behind a selected geometry.
        if (selected) {
          if (isPolygon) {
            L.polygon(latlngs, {
              pane: PANES.casing.name,
              color: color.hex,
              weight: 20,
              opacity: 0.16,
              fill: false,
              lineJoin: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: 'pk-glow',
            }).addTo(group);
          } else {
            L.polyline(latlngs, {
              pane: PANES.casing.name,
              color: color.hex,
              weight: 19,
              opacity: 0.16,
              lineCap: 'round',
              lineJoin: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: 'pk-glow',
            }).addTo(group);
          }
        }

        // Cream casing underneath, then the coloured geometry on top.
        const casing: L.Path = isPolygon
          ? L.polygon(latlngs, {
              pane: PANES.casing.name,
              color: CASING_COLOR,
              weight: casingWeight,
              opacity: 0.97,
              fill: false,
              lineJoin: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: 'pk-casing',
            })
          : L.polyline(latlngs, {
              pane: PANES.casing.name,
              color: CASING_COLOR,
              weight: casingWeight,
              opacity: 0.97,
              lineCap: 'round',
              lineJoin: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: 'pk-casing',
            });
        casing.addTo(group);

        const main: L.Path = isPolygon
          ? L.polygon(latlngs, {
              pane: PANES.vector.name,
              color: color.hex,
              weight: mainWeight,
              opacity: 1,
              fill: true,
              fillColor: color.hex,
              fillOpacity,
              lineJoin: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: selected ? 'pk-area pk-area--selected' : 'pk-area',
            })
          : L.polyline(latlngs, {
              pane: PANES.vector.name,
              color: color.hex,
              weight: mainWeight,
              opacity: 1,
              lineCap: 'round',
              lineJoin: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: selected ? 'pk-line pk-line--selected' : 'pk-line',
            });
        main.addTo(group);

        // Browse mode: a generous invisible hit target handles pointer/touch
        // and keyboard activation. In draw modes it is never created, so taps
        // always reach the map and add a vertex.
        if (browse) {
          const hoverMainWeight = isPolygon ? mainWeight + 0.8 : mainWeight + 1;
          const hoverCasingWeight = casingWeight + 1.6;
          const hoverFillOpacity = isPolygon
            ? Math.min(fillOpacity + 0.07, 0.44)
            : fillOpacity;

          const setHover = (active: boolean) => {
            main.setStyle(
              isPolygon
                ? {
                    weight: active ? hoverMainWeight : mainWeight,
                    fillOpacity: active ? hoverFillOpacity : fillOpacity,
                  }
                : { weight: active ? hoverMainWeight : mainWeight },
            );
            casing.setStyle({ weight: active ? hoverCasingWeight : casingWeight });
          };

          const hitOptions: L.PolylineOptions = {
            pane: PANES.hit.name,
            color: color.hex,
            weight: isPolygon ? 28 : 30,
            opacity: 0,
            fill: isPolygon,
            fillColor: color.hex,
            fillOpacity: 0,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: true,
            bubblingMouseEvents: false,
            className: isPolygon ? 'pk-hit pk-hit--area' : 'pk-hit',
          };
          const hit: L.Path = isPolygon
            ? L.polygon(latlngs, hitOptions)
            : L.polyline(latlngs, hitOptions);
          hit.addTo(group);

          hit.on('click', (event: L.LeafletEvent) => {
            stopLeafletPropagation(event);
            if (latestStateRef.current.mode !== 'browse') return;
            latestCallbacksRef.current.onFeaturePress(feature.id);
          });
          hit.on('mouseover', () => setHover(true));
          hit.on('mouseout', () => setHover(false));

          const hitElement = hit.getElement() as SVGElement | undefined;
          if (hitElement) {
            hitElement.setAttribute('data-feature-id', feature.id);
            hitElement.setAttribute('data-feature-type', feature.type);
            hitElement.setAttribute('role', 'button');
            hitElement.setAttribute('aria-label', getSelectLabel(feature.name));
            hitElement.setAttribute('tabindex', '0');
            hitElement.setAttribute('aria-pressed', selected ? 'true' : 'false');
            if (selected) hitElement.setAttribute('data-selected', 'true');

            const handleKeyDown = (domEvent: KeyboardEvent) => {
              if (
                domEvent.key !== 'Enter' &&
                domEvent.key !== ' ' &&
                domEvent.key !== 'Spacebar'
              ) {
                return;
              }
              domEvent.preventDefault();
              domEvent.stopPropagation();
              if (latestStateRef.current.mode !== 'browse') return;
              latestCallbacksRef.current.onFeaturePress(feature.id);
            };
            hitElement.addEventListener('keydown', handleKeyDown);
            overlayCleanupRef.current.push(() => {
              hitElement.removeEventListener('keydown', handleKeyDown);
            });
          }
        }

        // Selected geometry gets small cream vertex handles.
        if (selected) {
          for (const coordinate of coordinates) {
            L.circleMarker([coordinate.latitude, coordinate.longitude], {
              pane: PANES.handle.name,
              radius: isPolygon ? 5 : 4.8,
              color: color.hex,
              weight: 2.4,
              opacity: 1,
              fill: true,
              fillColor: HANDLE_FILL,
              fillOpacity: 1,
              interactive: false,
              bubblingMouseEvents: false,
              className: 'pk-vertex-handle',
            }).addTo(group);
          }
        }
      }

      // `features` is intentionally read from this render; the signature
      // captures every field that affects the layers.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [featureSignature, selectedId, mode, getContainer]);

    // -----------------------------------------------------------------------
    // Read-only case-study polygons (flood extent + affected land uses).
    // Drawn in their own low pane so editable features stay legible above;
    // holes are passed as nested rings and are therefore punched out by
    // Leaflet/SVG rather than accidentally painted as solid areas.
    // -----------------------------------------------------------------------
    const visibleCaseKey = visibleCaseLayerIds.join('|');

    useEffect(() => {
      const map = mapRef.current;
      const group = caseStudyGroupRef.current;
      const container = getContainer();

      if (container) {
        container.setAttribute(
          'data-case-visible-layers',
          caseStudy ? visibleCaseKey : '',
        );
        container.setAttribute(
          'data-case-selected',
          caseStudy && selectedCase
            ? `${selectedCase.layerId}:${selectedCase.polygonId}`
            : '',
        );
      }
      if (!map || !group) return;

      group.clearLayers();
      if (!caseStudy) {
        if (container) {
          container.setAttribute('data-case-layer-count', '0');
          container.setAttribute('data-case-polygon-count', '0');
        }
        return;
      }

      const visible = new Set(visibleCaseLayerIds);
      let renderedLayers = 0;
      let renderedPolygons = 0;

      for (const layer of caseStudy.layers) {
        if (!visible.has(layer.id)) continue;
        renderedLayers += 1;

        const isFloodLayer = layer.id === 'genangan';
        const isAgricultureLayer = layer.id === 'pertanian';
        const palette =
          FEATURE_COLORS[layer.colorKey] ??
          (isFloodLayer
            ? FEATURE_COLORS.ocean
            : isAgricultureLayer
              ? FEATURE_COLORS.forest
              : FEATURE_COLORS.clay);
        const baseWeight = isFloodLayer ? 1.6 : isAgricultureLayer ? 1.65 : 2.2;
        const baseStrokeOpacity = isFloodLayer ? 0.92 : 0.95;
        const baseFillOpacity = isFloodLayer
          ? 0.46
          : isAgricultureLayer
            ? 0.28
            : 0.66;

        for (const polygon of layer.polygons) {
          const selected =
            selectedCase?.layerId === layer.id &&
            selectedCase.polygonId === polygon.id;
          const latlngs = polygon.rings.map((ring: readonly CaseStudyLatLng[]) =>
            ring.map(
              ([latitude, longitude]) =>
                [latitude, longitude] as [number, number],
            ),
          );
          const restWeight = selected ? baseWeight + 1.8 : baseWeight;
          const restFillOpacity = selected
            ? Math.min(0.76, baseFillOpacity + 0.22)
            : baseFillOpacity;

          if (selected) {
            L.polygon(latlngs, {
              pane: PANES.caseVectors.name,
              color: palette.hex,
              weight: baseWeight + 8,
              opacity: 0.24,
              fill: false,
              lineJoin: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: 'pk-case-polygon-glow',
            }).addTo(group);
          }

          const path = L.polygon(latlngs, {
            pane: PANES.caseVectors.name,
            color: palette.hex,
            weight: restWeight,
            opacity: baseStrokeOpacity,
            fill: true,
            fillColor: palette.hex,
            fillOpacity: restFillOpacity,
            lineJoin: 'round',
            // The visible path is non-interactive; a generous invisible hit
            // target below handles pointer/touch so tiny polygons are usable.
            interactive: false,
            bubblingMouseEvents: false,
            className: [
              'pk-case-polygon',
              `pk-case-polygon--${layer.id}`,
              selected ? 'pk-case-polygon--selected' : '',
            ]
              .filter(Boolean)
              .join(' '),
          });
          path.addTo(group);
          if (selected) path.bringToFront();
          renderedPolygons += 1;

          const element = path.getElement() as SVGElement | undefined;
          if (element) {
            element.setAttribute('data-case-layer', layer.id);
            element.setAttribute('data-case-polygon', polygon.id);
            element.setAttribute(
              'data-case-polygon-number',
              String(polygon.number),
            );
            if (selected) element.setAttribute('data-selected', 'true');
            if (typeof document !== 'undefined') {
              // Native browser tooltip; no HTML interpolation of source text.
              const title = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'title',
              );
              title.textContent = getCaseStudyPolygonName(layer, polygon);
              element.appendChild(title);
            }
          }
        }
      }

      if (container) {
        container.setAttribute('data-case-layer-count', String(renderedLayers));
        container.setAttribute(
          'data-case-polygon-count',
          String(renderedPolygons),
        );
      }
      // The signature string captures visibility; caseStudy is a stable object.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      caseStudy,
      visibleCaseKey,
      selectedCase?.layerId,
      selectedCase?.polygonId,
      getContainer,
    ]);

    // -----------------------------------------------------------------------
    // Draft geometry + hover preview layers.
    // -----------------------------------------------------------------------
    const draftSignature = useMemo(() => buildDraftSignature(draft), [draft]);

    useEffect(() => {
      const map = mapRef.current;
      const group = draftGroupRef.current;
      if (!map || !group) return;

      group.clearLayers();
      previewGroupRef.current?.clearLayers();
      previewLayersRef.current = null;
      previewVisibleRef.current = false;

      if (!draft) return;
      if (draft.type === 'point') {
        const coordinate = draft.coordinate;
        if (!isValidCoordinate(coordinate)) return;
        // A pending point looks like the pin it will become once saved. It is
        // decorative only: taps still fall through to the map in draw mode.
        const draftPoint: MapFeature = {
          id: 'pk-draft-point',
          type: 'point',
          name: 'Titik baru',
          color: 'clay',
          createdAt: 0,
          updatedAt: 0,
          coordinate,
        };
        L.marker([coordinate.latitude, coordinate.longitude], {
          icon: createPinIcon(draftPoint, false, false),
          interactive: false,
          keyboard: false,
          bubblingMouseEvents: false,
          zIndexOffset: 1500,
        }).addTo(group);
        return;
      }
      const coordinates = (Array.isArray(draft.coordinates) ? draft.coordinates : []).filter(
        isValidCoordinate,
      );
      if (coordinates.length === 0) return;

      const latlngs = coordinates.map(
        (coordinate) => [coordinate.latitude, coordinate.longitude] as [number, number],
      );
      const colorHex = getDraftColorHex(draft.type);
      const isPolygon = draft.type === 'polygon';
      const hasShape = coordinates.length >= 2;
      const asArea = isPolygon && coordinates.length >= 3;

      // Dashed draft with a cream casing so it reads on any basemap detail.
      // A polygon closes and fills automatically once it has 3 vertices.
      if (hasShape) {
        if (asArea) {
          L.polygon(latlngs, {
            pane: PANES.draft.name,
            color: CASING_COLOR,
            weight: 8.5,
            opacity: 0.86,
            fill: false,
            lineJoin: 'round',
            interactive: false,
            bubblingMouseEvents: false,
            className: 'pk-draft-casing',
          }).addTo(group);
          L.polygon(latlngs, {
            pane: PANES.draft.name,
            color: colorHex,
            weight: 3.6,
            opacity: 1,
            fill: true,
            fillColor: colorHex,
            fillOpacity: 0.15,
            lineJoin: 'round',
            dashArray: '9 8',
            interactive: false,
            bubblingMouseEvents: false,
            className: 'pk-draft-shape pk-draft-shape--area',
          }).addTo(group);
        } else {
          L.polyline(latlngs, {
            pane: PANES.draft.name,
            color: CASING_COLOR,
            weight: 8.5,
            opacity: 0.86,
            lineCap: 'round',
            lineJoin: 'round',
            interactive: false,
            bubblingMouseEvents: false,
            className: 'pk-draft-casing',
          }).addTo(group);
          L.polyline(latlngs, {
            pane: PANES.draft.name,
            color: colorHex,
            weight: 3.6,
            opacity: 1,
            lineCap: 'round',
            lineJoin: 'round',
            dashArray: '9 8',
            interactive: false,
            bubblingMouseEvents: false,
            className: 'pk-draft-shape',
          }).addTo(group);
        }
      }

      // Numbered vertex handles; the last one is filled and gently pulsing.
      const lastIndex = coordinates.length - 1;
      coordinates.forEach((coordinate, index) => {
        const isLast = index === lastIndex;
        L.marker([coordinate.latitude, coordinate.longitude], {
          icon: createDraftHandleIcon(index + 1, colorHex, isLast),
          interactive: false,
          keyboard: false,
          bubblingMouseEvents: false,
          zIndexOffset: isLast ? 1400 : 1300,
        }).addTo(group);
      });

      // Preview layers stay detached until a mouse actually hovers the map.
      const previewLine = L.polyline([], {
        pane: PANES.preview.name,
        color: colorHex,
        weight: 3,
        opacity: 0.86,
        dashArray: '6 8',
        lineCap: 'round',
        interactive: false,
        bubblingMouseEvents: false,
        className: 'pk-draft-preview-line',
      });
      const previewClosing =
        isPolygon && coordinates.length >= 2
          ? L.polyline([], {
              pane: PANES.preview.name,
              color: colorHex,
              weight: 2.2,
              opacity: 0.55,
              dashArray: '3 8',
              lineCap: 'round',
              interactive: false,
              bubblingMouseEvents: false,
              className: 'pk-draft-preview-closing',
            })
          : null;
      const previewCursor = L.circleMarker([0, 0], {
        pane: PANES.previewCursor.name,
        radius: 4.2,
        color: '#FFFDF7',
        weight: 2.2,
        opacity: 1,
        fill: true,
        fillColor: colorHex,
        fillOpacity: 0.95,
        interactive: false,
        bubblingMouseEvents: false,
        className: 'pk-draft-preview-cursor',
      });
      const previewGhost = L.marker([0, 0], {
        icon: createGhostHandleIcon(coordinates.length + 1, colorHex),
        interactive: false,
        keyboard: false,
        bubblingMouseEvents: false,
        zIndexOffset: 1600,
      });

      previewLayersRef.current = {
        line: previewLine,
        closing: previewClosing,
        cursor: previewCursor,
        ghost: previewGhost,
        first: latlngs[0],
        last: latlngs[latlngs.length - 1],
      };
      // The signature covers the geometry/type this effect renders.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [draftSignature]);

    // -----------------------------------------------------------------------
    // Imperative camera controls.
    // -----------------------------------------------------------------------
    const flyToInitialView = useCallback(() => {
      const map = mapRef.current;
      if (!map) return;
      const target: [number, number] = [
        mapConfig.initialCenter.latitude,
        mapConfig.initialCenter.longitude,
      ];
      if (prefersReducedMotion()) {
        map.setView(target, mapConfig.initialZoom, { animate: false });
        return;
      }
      map.flyTo(target, mapConfig.initialZoom, {
        duration: CAMERA.duration,
        easeLinearity: 0.25,
      });
    }, []);

    const flyToCoordinateInternal = useCallback((coordinate: Coordinate, zoom?: number) => {
      const map = mapRef.current;
      if (!map || !isValidCoordinate(coordinate)) return;
      const currentZoom = map.getZoom();
      const requestedZoom =
        typeof zoom === 'number' && Number.isFinite(zoom)
          ? zoom
          : Math.max(currentZoom, CAMERA.singleZoom);
      const targetZoom = Math.min(
        mapConfig.maxZoom,
        Math.max(mapConfig.minZoom, requestedZoom),
      );
      const target: [number, number] = [coordinate.latitude, coordinate.longitude];
      if (prefersReducedMotion()) {
        map.setView(target, targetZoom, { animate: false });
        return;
      }
      map.flyTo(target, targetZoom, {
        duration: CAMERA.duration,
        easeLinearity: 0.25,
      });
    }, []);

    const flyToBoundsInternal = useCallback(
      (bounds: L.LatLngBounds, includePinHeadroom: boolean, maxZoom: number) => {
        const map = mapRef.current;
        if (!map || !bounds.isValid()) return;
        const padding = computeBoundsPadding(map, includePinHeadroom);
        if (prefersReducedMotion()) {
          map.fitBounds(bounds, {
            paddingTopLeft: padding.paddingTopLeft,
            paddingBottomRight: padding.paddingBottomRight,
            maxZoom,
            animate: false,
          });
          return;
        }
        map.flyToBounds(bounds, {
          paddingTopLeft: padding.paddingTopLeft,
          paddingBottomRight: padding.paddingBottomRight,
          maxZoom,
          duration: CAMERA.duration,
          easeLinearity: 0.25,
        });
      },
      [],
    );

    const focusOn = useCallback(
      (feature: MapFeature) => {
        const map = mapRef.current;
        if (!map) return;
        const coordinates = dedupeCoordinates(getRenderableCoordinates(feature));
        if (coordinates.length === 0) {
          flyToInitialView();
          return;
        }
        if (coordinates.length === 1) {
          flyToCoordinateInternal(coordinates[0]);
          return;
        }
        flyToBoundsInternal(boundsForCoordinates(coordinates), false, CAMERA.focusMaxZoom);
      },
      [flyToBoundsInternal, flyToCoordinateInternal, flyToInitialView],
    );

    const focusOnCoordinate = useCallback(
      (coordinate: Coordinate, zoom?: number) => {
        flyToCoordinateInternal(coordinate, zoom);
      },
      [flyToCoordinateInternal],
    );

    const fitAll = useCallback(
      (list: MapFeature[], extraCoordinates: readonly Coordinate[] = []) => {
        const map = mapRef.current;
        if (!map) return;
        const all: Coordinate[] = [];
        let hasPoint = false;
        for (const feature of Array.isArray(list) ? list : []) {
          const coordinates = getRenderableCoordinates(feature);
          if (coordinates.length === 0) continue;
          if (feature.type === 'point') hasPoint = true;
          all.push(...coordinates);
        }
        for (const coordinate of Array.isArray(extraCoordinates)
          ? extraCoordinates
          : []) {
          if (isValidCoordinate(coordinate)) all.push(coordinate);
        }
        const unique = dedupeCoordinates(all);
        if (unique.length === 0) {
          flyToInitialView();
          return;
        }
        if (unique.length === 1) {
          flyToCoordinateInternal(unique[0]);
          return;
        }
        flyToBoundsInternal(
          boundsForCoordinates(unique),
          hasPoint,
          CAMERA.fitAllMaxZoom,
        );
      },
      [flyToBoundsInternal, flyToCoordinateInternal, flyToInitialView],
    );

    const zoomBy = useCallback((delta: number) => {
      const map = mapRef.current;
      if (!map) return;
      const targetZoom = Math.min(
        mapConfig.maxZoom,
        Math.max(mapConfig.minZoom, map.getZoom() + delta),
      );
      if (prefersReducedMotion()) {
        map.setZoom(targetZoom, { animate: false });
        return;
      }
      map.setZoom(targetZoom, { animate: true, duration: CAMERA.zoomStepDuration });
    }, []);

    const zoomIn = useCallback(() => zoomBy(1), [zoomBy]);
    const zoomOut = useCallback(() => zoomBy(-1), [zoomBy]);

    useImperativeHandle(
      ref,
      () => ({ zoomIn, zoomOut, focusOn, focusOnCoordinate, fitAll }),
      [zoomIn, zoomOut, focusOn, focusOnCoordinate, fitAll],
    );

    return <View ref={containerRef} testID="map-canvas" style={styles.root} />;
  },
);

MapCanvas.displayName = 'MapCanvas';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    alignSelf: 'stretch',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: colors.mapBackground,
  },
});

export type { DraftGeometry, MapCanvasHandle, MapCanvasProps, MapMode } from './types';
export default MapCanvas;
