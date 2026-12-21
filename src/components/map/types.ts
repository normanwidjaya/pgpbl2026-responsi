import type { Coordinate, FeatureType, MapFeature } from '../../domain/feature';
import type {
  CaseStudyDataset,
  CaseStudySelection,
} from '../../domain/caseStudy';
import type { BasemapId } from '../../config/map';

export type MapMode = 'browse' | FeatureType;

/** A point, line, or area that is still being drawn (not saved yet). */
export type DraftGeometry =
  | { type: 'point'; coordinate: Coordinate }
  | { type: 'polyline' | 'polygon'; coordinates: Coordinate[] };

export interface MapCanvasHandle {
  zoomIn(): void;
  zoomOut(): void;
  /** Fits the camera to a feature's geometry. */
  focusOn(feature: MapFeature): void;
  /** Moves the camera to a single coordinate. */
  focusOnCoordinate(coordinate: Coordinate, zoom?: number): void;
  /**
   * Fits all given features plus optional extra coordinates (used for the
   * case-study extent); falls back to the initial view when both are empty.
   */
  fitAll(features: MapFeature[], extraCoordinates?: readonly Coordinate[]): void;
}

export interface MapCanvasProps {
  features: MapFeature[];
  selectedId: string | null;
  mode: MapMode;
  draft: DraftGeometry | null;
  /**
   * Tile basemap to display. Defaults to the street map (OpenStreetMap).
   * Changing it swaps only the tile layer — camera, overlays and event
   * handlers stay untouched. Satellite imagery is `'satellite'`.
   */
  basemap?: BasemapId;
  /**
   * Read-only Sukoharjo flood sample. Pass `null` outside case-study view.
   * These polygons can contain holes and are never written to a repository.
   */
  caseStudy?: CaseStudyDataset | null;
  /** Layer ids from `caseStudy.layers` that should currently be visible. */
  visibleCaseLayerIds?: readonly string[];
  /** Highlighted sample polygon (independent from `selectedId`). */
  selectedCase?: CaseStudySelection | null;
  onCasePolygonPress?: (layerId: string, polygonId: string) => void;
  /**
   * Called for a click/tap on the map background. The parent decides whether
   * this adds a vertex, creates a point, or clears the selection.
   */
  onMapPress(coordinate: Coordinate): void;
  /** Called when a saved marker, polyline, or polygon is activated in browse mode. */
  onFeaturePress(id: string): void;
  /** Called once the Leaflet map is ready and tiles start loading. */
  onMapReady?: () => void;
}
