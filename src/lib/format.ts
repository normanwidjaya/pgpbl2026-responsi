import type { Coordinate } from '../domain/feature';

const idNumber = (value: number, maximumFractionDigits: number): string =>
  new Intl.NumberFormat('id-ID', {
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(value);

/** Formats metres as "840 m" or "1,24 km". */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) {
    return `${idNumber(Math.round(meters), 0)} m`;
  }
  return `${idNumber(meters / 1000, 2)} km`;
}

/** Formats square metres as "640 m²", "2,4 ha", or "1,2 km²". */
export function formatArea(squareMeters: number): string {
  if (!Number.isFinite(squareMeters) || squareMeters < 0) return '—';
  if (squareMeters < 10_000) {
    return `${idNumber(Math.round(squareMeters), 0)} m²`;
  }
  if (squareMeters < 1_000_000) {
    return `${idNumber(squareMeters / 10_000, 2)} ha`;
  }
  return `${idNumber(squareMeters / 1_000_000, 2)} km²`;
}

/** Formats an area expressed in hectares, e.g. "436,23 ha" or "3,2 ha". */
export function formatHectares(
  areaHa: number,
  maximumFractionDigits = 2,
): string {
  if (!Number.isFinite(areaHa) || areaHa < 0) return '—';
  return `${idNumber(areaHa, Math.max(0, maximumFractionDigits))} ha`;
}

/** e.g. "7,77130° LS" */
export function formatLatitude(latitude: number): string {
  if (!Number.isFinite(latitude)) return '—';
  const hemisphere = latitude >= 0 ? 'LU' : 'LS';
  const value = Math.abs(latitude).toLocaleString('id-ID', {
    minimumFractionDigits: 5,
    maximumFractionDigits: 5,
  });
  return `${value}° ${hemisphere}`;
}

/** e.g. "110,37780° BT" */
export function formatLongitude(longitude: number): string {
  if (!Number.isFinite(longitude)) return '—';
  const hemisphere = longitude >= 0 ? 'BT' : 'BB';
  const value = Math.abs(longitude).toLocaleString('id-ID', {
    minimumFractionDigits: 5,
    maximumFractionDigits: 5,
  });
  return `${value}° ${hemisphere}`;
}

export function formatCoordinate(coordinate: Coordinate): string {
  return `${formatLatitude(coordinate.latitude)}, ${formatLongitude(
    coordinate.longitude,
  )}`;
}

/** Compact coordinate for dense list rows, e.g. "7,7713° LS · 110,3778° BT". */
export function formatCoordinateShort(coordinate: Coordinate): string {
  if (
    !Number.isFinite(coordinate.latitude) ||
    !Number.isFinite(coordinate.longitude)
  ) {
    return '—';
  }
  const lat = Math.abs(coordinate.latitude).toLocaleString('id-ID', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
  const lng = Math.abs(coordinate.longitude).toLocaleString('id-ID', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
  return `${lat}° ${coordinate.latitude >= 0 ? 'LU' : 'LS'} · ${lng}° ${
    coordinate.longitude >= 0 ? 'BT' : 'BB'
  }`;
}

/** Timestamp in the user's locale, e.g. "21 Des 2026, 14.42". */
export function formatUpdatedAt(timestamp: number): string {
  if (!Number.isFinite(timestamp)) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatCount(count: number, singular: string, plural?: string): string {
  return `${idNumber(count, 0)} ${count === 1 ? singular : (plural ?? singular)}`;
}
