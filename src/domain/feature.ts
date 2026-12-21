/**
 * Core domain model for map features.
 *
 * Coordinates are objects with latitude/longitude (degrees, WGS84) because they
 * read naturally in the UI and serialise cleanly to Firebase Realtime Database.
 * When exporting to GeoJSON later, remember GeoJSON uses [longitude, latitude].
 */

export const FEATURE_TYPES = ['point', 'polyline', 'polygon'] as const;
export type FeatureType = (typeof FEATURE_TYPES)[number];

/** Longest display name kept after normalization (characters, not bytes). */
export const MAX_FEATURE_NAME_LENGTH = 120;

/** Longest note kept on a feature (characters, not bytes). */
export const MAX_FEATURE_DESCRIPTION_LENGTH = 500;

export const FEATURE_COLOR_IDS = [
  'forest',
  'ocean',
  'clay',
  'amber',
  'plum',
  'slate',
] as const;
export type FeatureColor = (typeof FEATURE_COLOR_IDS)[number];

export interface FeatureColorStyle {
  /** Indonesian colour name shown to users and screen readers. */
  label: string;
  /** Main colour for strokes, pins and fills. */
  hex: string;
  /** Pale tint for icon tiles and selected backgrounds. */
  soft: string;
}

export const FEATURE_COLORS: Record<FeatureColor, FeatureColorStyle> = {
  // Theme-aware CSS variables: the same hues stay readable in light and dark
  // (see src/styles/global.css). Leaflet/SVG resolve them natively.
  forest: {
    label: 'Hijau hutan',
    hex: 'var(--sp-feature-forest)',
    soft: 'var(--sp-feature-forest-soft)',
  },
  ocean: {
    label: 'Biru laut',
    hex: 'var(--sp-feature-ocean)',
    soft: 'var(--sp-feature-ocean-soft)',
  },
  clay: {
    label: 'Terakota',
    hex: 'var(--sp-feature-clay)',
    soft: 'var(--sp-feature-clay-soft)',
  },
  amber: {
    label: 'Kuning tanah',
    hex: 'var(--sp-feature-amber)',
    soft: 'var(--sp-feature-amber-soft)',
  },
  plum: {
    label: 'Ungu',
    hex: 'var(--sp-feature-plum)',
    soft: 'var(--sp-feature-plum-soft)',
  },
  slate: {
    label: 'Batu sabak',
    hex: 'var(--sp-feature-slate)',
    soft: 'var(--sp-feature-slate-soft)',
  },
};

export interface FeatureTypeMeta {
  /** Short label for buttons, filters and badges. */
  label: string;
  /** Full name for detail views. */
  title: string;
  /** One-line explanation of what can be created. */
  description: string;
  /** Default colour applied to newly created features. */
  defaultColor: FeatureColor;
  /** Minimum number of coordinates required for a valid feature. */
  minCoordinates: number;
  /** Instruction shown while drawing. */
  drawHint: string;
}

export const FEATURE_TYPE_META: Record<FeatureType, FeatureTypeMeta> = {
  point: {
    label: 'Titik',
    title: 'Titik lokasi',
    description: 'Tandai satu lokasi',
    defaultColor: 'clay',
    minCoordinates: 1,
    drawHint: 'Ketuk peta untuk menaruh titik.',
  },
  polyline: {
    label: 'Garis',
    title: 'Garis rute',
    description: 'Gambar jalur antar titik',
    defaultColor: 'forest',
    minCoordinates: 2,
    drawHint: 'Ketuk peta untuk menambah titik garis.',
  },
  polygon: {
    label: 'Area',
    title: 'Area wilayah',
    description: 'Buat batas area',
    defaultColor: 'ocean',
    minCoordinates: 3,
    drawHint: 'Ketuk peta untuk menambah sudut.',
  },
};

export interface Coordinate {
  latitude: number;
  longitude: number;
}

interface FeatureMeta {
  /** Stable identifier generated on the client so local drafts and RTDB keys match. */
  id: string;
  /** Human-friendly name, editable later. */
  name: string;
  /**
   * Free-form note about the object ("Keterangan" in the UI). Optional so
   * records created before notes existed stay valid; omitted when empty.
   */
  description?: string;
  /** Palette key, not a raw hex value, so themes can evolve safely. */
  color: FeatureColor;
  /** Unix timestamps in milliseconds. */
  createdAt: number;
  updatedAt: number;
}

export interface PointFeature extends FeatureMeta {
  type: 'point';
  coordinate: Coordinate;
}

export interface PolylineFeature extends FeatureMeta {
  type: 'polyline';
  coordinates: Coordinate[];
}

export interface PolygonFeature extends FeatureMeta {
  type: 'polygon';
  coordinates: Coordinate[];
}

export type MapFeature = PointFeature | PolylineFeature | PolygonFeature;

export function isFeatureType(value: unknown): value is FeatureType {
  return (
    typeof value === 'string' &&
    (FEATURE_TYPES as readonly string[]).includes(value)
  );
}

export function isFeatureColor(value: unknown): value is FeatureColor {
  return (
    typeof value === 'string' &&
    (FEATURE_COLOR_IDS as readonly string[]).includes(value)
  );
}

/** Returns all coordinates of a feature in drawing order. */
export function getFeatureCoordinates(feature: MapFeature): Coordinate[] {
  return feature.type === 'point' ? [feature.coordinate] : feature.coordinates;
}

/**
 * Returns a sensible camera target for a feature.
 * For lines and polygons this is the midpoint of the bounding box.
 */
export function getFeatureCenter(feature: MapFeature): Coordinate {
  const coordinates = getFeatureCoordinates(feature);
  if (coordinates.length === 0) {
    return { latitude: 0, longitude: 0 };
  }
  if (coordinates.length === 1) {
    return { ...coordinates[0] };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const coordinate of coordinates) {
    minLat = Math.min(minLat, coordinate.latitude);
    maxLat = Math.max(maxLat, coordinate.latitude);
    minLng = Math.min(minLng, coordinate.longitude);
    maxLng = Math.max(maxLng, coordinate.longitude);
  }

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
  };
}

/**
 * Generates the next available default name for a feature type:
 * "Titik 1", "Garis 1", "Area 1", and so on.
 */
export function getNextFeatureName(
  features: readonly MapFeature[],
  type: FeatureType,
): string {
  const prefix =
    type === 'point' ? 'Titik' : type === 'polyline' ? 'Garis' : 'Area';
  const usedNames = new Set(
    features
      .filter((feature) => feature.type === type)
      .map((feature) => feature.name.trim().toLocaleLowerCase('id-ID')),
  );

  let index = 1;
  while (usedNames.has(`${prefix} ${index}`.toLocaleLowerCase('id-ID'))) {
    index += 1;
  }
  return `${prefix} ${index}`;
}
