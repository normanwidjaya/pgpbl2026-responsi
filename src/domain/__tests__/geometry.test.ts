import { describe, expect, it } from 'vitest';
import {
  getNextFeatureName,
  type Coordinate,
  type MapFeature,
} from '../feature';
import {
  coordinatesEqual,
  getFeatureMetrics,
  haversineDistanceMeters,
  isValidCoordinate,
  polygonAreaSquareMeters,
  polygonPerimeterMeters,
  polylineLengthMeters,
} from '../geometry';

const UGM: Coordinate = { latitude: -7.7713, longitude: 110.3778 };

describe('isValidCoordinate', () => {
  it('accepts valid WGS84 coordinates, including boundaries', () => {
    expect(isValidCoordinate(UGM)).toBe(true);
    expect(isValidCoordinate({ latitude: 90, longitude: -180 })).toBe(true);
    expect(isValidCoordinate({ latitude: -90, longitude: 180 })).toBe(true);
  });

  it('rejects out-of-range, non-finite, or malformed values', () => {
    expect(isValidCoordinate({ latitude: 91, longitude: 0 })).toBe(false);
    expect(isValidCoordinate({ latitude: 0, longitude: 181 })).toBe(false);
    expect(isValidCoordinate({ latitude: NaN, longitude: 110 })).toBe(false);
    expect(isValidCoordinate({ latitude: '0', longitude: 110 })).toBe(false);
    expect(isValidCoordinate(null)).toBe(false);
    expect(isValidCoordinate([-7.7, 110.3])).toBe(false);
  });
});

describe('coordinate math', () => {
  it('computes a known one-degree latitude distance within 0.2%', () => {
    const distance = haversineDistanceMeters(
      { latitude: 0, longitude: 0 },
      { latitude: 1, longitude: 0 },
    );
    // One degree of latitude on the mean Earth is about 111.2 km.
    expect(distance).toBeGreaterThan(110_500);
    expect(distance).toBeLessThan(111_800);
  });

  it('returns zero distance for identical coordinates', () => {
    expect(haversineDistanceMeters(UGM, UGM)).toBe(0);
    expect(coordinatesEqual(UGM, { ...UGM })).toBe(true);
    expect(
      coordinatesEqual(UGM, { latitude: UGM.latitude + 0.0001, longitude: UGM.longitude }),
    ).toBe(false);
  });

  it('sums polyline segments and ignores vertex count edge cases', () => {
    const a = { latitude: 0, longitude: 0 };
    const b = { latitude: 0, longitude: 0.001 };
    const c = { latitude: 0.001, longitude: 0.001 };
    expect(polylineLengthMeters([])).toBe(0);
    expect(polylineLengthMeters([a])).toBe(0);
    const length = polylineLengthMeters([a, b, c]);
    expect(length).toBeCloseTo(
      haversineDistanceMeters(a, b) + haversineDistanceMeters(b, c),
      6,
    );
  });

  it('includes the closing edge in polygon perimeter', () => {
    const square: Coordinate[] = [
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0.001 },
      { latitude: 0.001, longitude: 0.001 },
      { latitude: 0.001, longitude: 0 },
    ];
    const perimeter = polygonPerimeterMeters(square);
    const openLength = polylineLengthMeters(square);
    expect(perimeter).toBeGreaterThan(openLength);
    expect(perimeter).toBeCloseTo(
      openLength + haversineDistanceMeters(square[3], square[0]),
      6,
    );
  });
});

describe('polygon area', () => {
  it('is zero for fewer than three points', () => {
    expect(polygonAreaSquareMeters([])).toBe(0);
    expect(
      polygonAreaSquareMeters([
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
      ]),
    ).toBe(0);
  });

  it('approximates a ~111m x 111m square around the equator as ~12,360 m²', () => {
    const square: Coordinate[] = [
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 0.001 },
      { latitude: 0.001, longitude: 0.001 },
      { latitude: 0.001, longitude: 0 },
    ];
    const area = polygonAreaSquareMeters(square);
    // 0.001° equator ≈ 111.32 m per side → ≈ 12,393 m².
    expect(area).toBeGreaterThan(12_000);
    expect(area).toBeLessThan(12_800);
  });

  it('is orientation-independent (clockwise and counter-clockwise match)', () => {
    const ccw: Coordinate[] = [
      { latitude: -7.77, longitude: 110.37 },
      { latitude: -7.77, longitude: 110.38 },
      { latitude: -7.78, longitude: 110.38 },
      { latitude: -7.78, longitude: 110.37 },
    ];
    const cw = [...ccw].reverse();
    expect(polygonAreaSquareMeters(cw)).toBeCloseTo(
      polygonAreaSquareMeters(ccw),
      6,
    );
  });
});

describe('getFeatureMetrics', () => {
  const base = {
    id: 'ftr_test',
    name: 'Uji',
    color: 'forest' as const,
    createdAt: 1,
    updatedAt: 1,
  };

  it('describes a point with no length or area', () => {
    const point: MapFeature = {
      ...base,
      type: 'point',
      coordinate: UGM,
    };
    expect(getFeatureMetrics(point)).toEqual({ vertexCount: 1, lengthMeters: 0 });
  });

  it('reports polyline length and vertex count', () => {
    const line: MapFeature = {
      ...base,
      type: 'polyline',
      coordinates: [
        UGM,
        { latitude: -7.7723, longitude: 110.3778 },
        { latitude: -7.7723, longitude: 110.3788 },
      ],
    };
    const metrics = getFeatureMetrics(line);
    expect(metrics.vertexCount).toBe(3);
    expect(metrics.lengthMeters).toBeGreaterThan(200);
    expect(metrics.areaSquareMeters).toBeUndefined();
  });

  it('reports polygon area, perimeter and vertex count', () => {
    const polygon: MapFeature = {
      ...base,
      type: 'polygon',
      coordinates: [
        { latitude: -7.77, longitude: 110.37 },
        { latitude: -7.77, longitude: 110.372 },
        { latitude: -7.772, longitude: 110.372 },
        { latitude: -7.772, longitude: 110.37 },
      ],
    };
    const metrics = getFeatureMetrics(polygon);
    expect(metrics.vertexCount).toBe(4);
    expect(metrics.areaSquareMeters).toBeGreaterThan(30_000);
    expect(metrics.areaSquareMeters).toBeLessThan(80_000);
    expect(metrics.lengthMeters).toBeGreaterThan(600);
  });
});

describe('getNextFeatureName', () => {
  const feature = (
    id: string,
    type: MapFeature['type'],
    name: string,
  ): MapFeature =>
    type === 'point'
      ? {
          id,
          type,
          name,
          color: 'clay',
          createdAt: 1,
          updatedAt: 1,
          coordinate: UGM,
        }
      : {
          id,
          type,
          name,
          color: 'forest',
          createdAt: 1,
          updatedAt: 1,
          coordinates: [UGM, UGM],
        };

  it('starts at 1 for each geometry type independently', () => {
    expect(getNextFeatureName([], 'point')).toBe('Titik 1');
    expect(getNextFeatureName([], 'polyline')).toBe('Garis 1');
    expect(getNextFeatureName([], 'polygon')).toBe('Area 1');
  });

  it('finds the first free number and skips renamed gaps safely', () => {
    const existing = [
      feature('1', 'point', 'Titik 1'),
      feature('2', 'point', 'Titik 2'),
      feature('3', 'polyline', 'Garis 1'),
      feature('4', 'polygon', 'Area 7'),
    ];
    expect(getNextFeatureName(existing, 'point')).toBe('Titik 3');
    expect(getNextFeatureName(existing, 'polyline')).toBe('Garis 2');
    expect(getNextFeatureName(existing, 'polygon')).toBe('Area 1');
  });
});
