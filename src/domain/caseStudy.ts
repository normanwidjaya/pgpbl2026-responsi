import type { Coordinate, FeatureColor } from './feature';

/**
 * Read-only case-study data (not a user-editable MapFeature).
 *
 * The Sukoharjo flood shapefiles contain real polygon holes, while the
 * editable Feature model is a single ring. Keeping the case study in its own
 * type lets it preserve every hole without changing the CRUD/storage contract.
 */
export type CaseStudyLatLng = readonly [latitude: number, longitude: number];

export interface CaseStudyPolygon {
  readonly id: string;
  /** One-based source record number, also used for the human-readable name. */
  readonly number: number;
  readonly areaHa: number;
  /** Number of raster pixels reported by the shapefile's `count` attribute. */
  readonly pixelCount: number;
  /** Estimated people exposed (`penduduk`), present on the flood layer only. */
  readonly population?: number;
  /**
   * Polygon rings in Leaflet order: the outer ring followed by zero or more
   * holes, each as [latitude, longitude] tuples.
   */
  readonly rings: readonly (readonly CaseStudyLatLng[])[];
}

export interface CaseStudyLayer {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly singularLabel: string;
  readonly colorKey: FeatureColor;
  readonly description: string;
  readonly polygons: readonly CaseStudyPolygon[];
}

export interface CaseStudyBounds {
  readonly south: number;
  readonly west: number;
  readonly north: number;
  readonly east: number;
}

export interface CaseStudyDataset {
  readonly schemaVersion: number;
  readonly id: string;
  readonly title: string;
  readonly areaLabel: string;
  readonly periodLabel: string;
  readonly summary: string;
  readonly caveat: string;
  readonly sourceLabel: string;
  readonly bounds: CaseStudyBounds;
  readonly layers: readonly CaseStudyLayer[];
}

export interface CaseStudySelection {
  readonly layerId: string;
  readonly polygonId: string;
}

export interface CaseStudySummary {
  readonly layerCount: number;
  readonly polygonCount: number;
  readonly floodedAreaHa: number;
  readonly agricultureAreaHa: number;
  readonly settlementAreaHa: number;
  readonly estimatedPopulation: number;
}

export function getCaseStudyLayer(
  dataset: CaseStudyDataset,
  layerId: string,
): CaseStudyLayer | null {
  return dataset.layers.find((layer) => layer.id === layerId) ?? null;
}

export function getCaseStudyPolygon(
  dataset: CaseStudyDataset,
  selection: CaseStudySelection | null | undefined,
): { layer: CaseStudyLayer; polygon: CaseStudyPolygon } | null {
  if (!selection) return null;
  const layer = getCaseStudyLayer(dataset, selection.layerId);
  if (!layer) return null;
  const polygon = layer.polygons.find((item) => item.id === selection.polygonId);
  return polygon ? { layer, polygon } : null;
}

export function sumCaseStudyAreaHa(layer: CaseStudyLayer): number {
  return layer.polygons.reduce((total, polygon) => total + polygon.areaHa, 0);
}

export function getCaseStudySummary(
  dataset: CaseStudyDataset,
): CaseStudySummary {
  const floodLayer = getCaseStudyLayer(dataset, 'genangan');
  const agricultureLayer = getCaseStudyLayer(dataset, 'pertanian');
  const settlementLayer = getCaseStudyLayer(dataset, 'permukiman');
  return {
    layerCount: dataset.layers.length,
    polygonCount: dataset.layers.reduce(
      (total, layer) => total + layer.polygons.length,
      0,
    ),
    floodedAreaHa: floodLayer ? sumCaseStudyAreaHa(floodLayer) : 0,
    agricultureAreaHa: agricultureLayer
      ? sumCaseStudyAreaHa(agricultureLayer)
      : 0,
    settlementAreaHa: settlementLayer
      ? sumCaseStudyAreaHa(settlementLayer)
      : 0,
    estimatedPopulation:
      floodLayer?.polygons.reduce(
        (total, polygon) => total + (polygon.population ?? 0),
        0,
      ) ?? 0,
  };
}

/** "Genangan #025" / "Lahan pertanian #007" — stable, zero-padded display name. */
export function getCaseStudyPolygonName(
  layer: CaseStudyLayer,
  polygon: CaseStudyPolygon,
): string {
  return `${layer.singularLabel} #${String(polygon.number).padStart(3, '0')}`;
}

/** Bounding-box midpoint of a polygon, for camera focus. */
export function getCaseStudyPolygonCenter(
  polygon: CaseStudyPolygon,
): Coordinate {
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  for (const [latitude, longitude] of polygon.rings[0] ?? []) {
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);
    west = Math.min(west, longitude);
    east = Math.max(east, longitude);
  }
  if (!Number.isFinite(south) || !Number.isFinite(west)) {
    return { latitude: 0, longitude: 0 };
  }
  return {
    latitude: (south + north) / 2,
    longitude: (west + east) / 2,
  };
}

/** Suggested zoom for focusing one case-study polygon (based on its area). */
export function getCaseStudyPolygonFocusZoom(polygon: CaseStudyPolygon): number {
  if (polygon.areaHa >= 100) return 12;
  if (polygon.areaHa >= 10) return 13;
  if (polygon.areaHa >= 1) return 15;
  return 16;
}

export function getCaseStudyCenter(dataset: CaseStudyDataset): Coordinate {
  return {
    latitude: (dataset.bounds.south + dataset.bounds.north) / 2,
    longitude: (dataset.bounds.west + dataset.bounds.east) / 2,
  };
}
