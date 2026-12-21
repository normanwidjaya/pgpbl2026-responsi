import type { Coordinate, MapFeature } from './feature';

const EARTH_RADIUS_METERS = 6_378_137;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function isValidCoordinate(value: unknown): value is Coordinate {
  if (!value || typeof value !== 'object') return false;
  const { latitude, longitude } = value as Record<string, unknown>;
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

export function coordinatesEqual(a: Coordinate, b: Coordinate): boolean {
  return (
    Math.abs(a.latitude - b.latitude) < 1e-9 &&
    Math.abs(a.longitude - b.longitude) < 1e-9
  );
}

/** Great-circle distance between two coordinates, in metres. */
export function haversineDistanceMeters(a: Coordinate, b: Coordinate): number {
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLng = toRadians(b.longitude - a.longitude);

  const sinLat = Math.sin(deltaLat / 2);
  const sinLng = Math.sin(deltaLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Total length of an open polyline, in metres. */
export function polylineLengthMeters(coordinates: readonly Coordinate[]): number {
  let total = 0;
  for (let index = 1; index < coordinates.length; index += 1) {
    total += haversineDistanceMeters(
      coordinates[index - 1],
      coordinates[index],
    );
  }
  return total;
}

/**
 * Perimeter of a polygon, including the closing edge from the last vertex
 * back to the first.
 */
export function polygonPerimeterMeters(
  coordinates: readonly Coordinate[],
): number {
  if (coordinates.length < 2) return 0;
  let total = 0;
  for (let index = 0; index < coordinates.length; index += 1) {
    const next = (index + 1) % coordinates.length;
    total += haversineDistanceMeters(coordinates[index], coordinates[next]);
  }
  return total;
}

/**
 * Approximate geodesic area of a simple polygon on a spherical Earth, in m².
 * This is the well-known spherical excess formula used by Turf.js and
 * Leaflet.GeometryUtil. It is accurate for neighbourhood-scale mapping and
 * avoids the distortion of a naive degree-based shoelace calculation.
 */
export function polygonAreaSquareMeters(
  coordinates: readonly Coordinate[],
): number {
  if (coordinates.length < 3) return 0;

  let total = 0;
  for (let index = 0; index < coordinates.length; index += 1) {
    const current = coordinates[index];
    const next = coordinates[(index + 1) % coordinates.length];
    total +=
      toRadians(next.longitude - current.longitude) *
      (2 +
        Math.sin(toRadians(current.latitude)) +
        Math.sin(toRadians(next.latitude)));
  }

  return Math.abs((total * EARTH_RADIUS_METERS * EARTH_RADIUS_METERS) / 2);
}

export interface FeatureMetrics {
  vertexCount: number;
  /** Length for polylines, perimeter for polygons, 0 for points. */
  lengthMeters: number;
  /** Only present for polygons. */
  areaSquareMeters?: number;
}

export function getFeatureMetrics(feature: MapFeature): FeatureMetrics {
  if (feature.type === 'point') {
    return { vertexCount: 1, lengthMeters: 0 };
  }
  if (feature.type === 'polyline') {
    return {
      vertexCount: feature.coordinates.length,
      lengthMeters: polylineLengthMeters(feature.coordinates),
    };
  }
  return {
    vertexCount: feature.coordinates.length,
    lengthMeters: polygonPerimeterMeters(feature.coordinates),
    areaSquareMeters: polygonAreaSquareMeters(feature.coordinates),
  };
}
