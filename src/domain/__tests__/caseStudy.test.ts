import { describe, expect, it } from 'vitest';
import { SUKOHARJO_FLOOD_CASE } from '../../data/sukoharjoFloodCase';
import { FEATURE_COLORS, type FeatureColor } from '../feature';
import {
  getCaseStudyCenter,
  getCaseStudyLayer,
  getCaseStudyPolygon,
  getCaseStudyPolygonCenter,
  getCaseStudyPolygonFocusZoom,
  getCaseStudyPolygonName,
  getCaseStudySummary,
  sumCaseStudyAreaHa,
  type CaseStudyPolygon,
} from '../caseStudy';

const dataset = SUKOHARJO_FLOOD_CASE;

/**
 * Independent spherical-excess calculation (same formula as the generator) so
 * the checked-in JSON can be verified without executing the .mjs converter.
 */
function geodesicAreaHa(polygon: CaseStudyPolygon): number {
  const earthRadiusMeters = 6_378_137;
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const signedRingArea = (ring: readonly (readonly number[])[]) => {
    let total = 0;
    for (let index = 0; index < ring.length; index += 1) {
      const [latA, lngA] = ring[index];
      const [latB, lngB] = ring[(index + 1) % ring.length];
      total +=
        radians(lngB - lngA) *
        (2 + Math.sin(radians(latA)) + Math.sin(radians(latB)));
    }
    return (total * earthRadiusMeters * earthRadiusMeters) / 2;
  };
  const [outer, ...holes] = polygon.rings;
  const net =
    signedRingArea(outer) +
    holes.reduce((sum, hole) => sum + signedRingArea(hole), 0);
  return net / 10_000;
}

describe('contoh kasus Banjir Sukoharjo', () => {
  it('bundles the three source layers with the expected feature counts', () => {
    expect(dataset.id).toBe('banjir-sukoharjo-2023');
    expect(dataset.title).toBe('Banjir Sukoharjo');
    expect(dataset.layers.map((layer) => layer.id)).toEqual([
      'genangan',
      'pertanian',
      'permukiman',
    ]);
    expect(dataset.layers.map((layer) => layer.polygons.length)).toEqual([
      447, 408, 63,
    ]);
    expect(new Set(dataset.layers.map((layer) => layer.id)).size).toBe(3);
    expect(dataset.sourceLabel).toContain('Shapefile');
    expect(dataset.caveat.toLowerCase()).toContain('bukan data resmi');
  });

  it('uses known palette keys for every layer', () => {
    for (const layer of dataset.layers) {
      expect(Object.keys(FEATURE_COLORS)).toContain(layer.colorKey);
      expect(FEATURE_COLORS[layer.colorKey as FeatureColor]).toBeDefined();
    }
  });

  it('keeps every polygon geometrically valid inside the Sukoharjo bounds', () => {
    const { south, west, north, east } = dataset.bounds;
    const ids = new Set<string>();

    for (const layer of dataset.layers) {
      layer.polygons.forEach((polygon, index) => {
        expect(polygon.id).toBe(
          `${layer.id}-${String(index + 1).padStart(3, '0')}`,
        );
        expect(polygon.number).toBe(index + 1);
        expect(ids.has(polygon.id)).toBe(false);
        ids.add(polygon.id);
        expect(polygon.areaHa).toBeGreaterThan(0);
        expect(Number.isInteger(polygon.pixelCount)).toBe(true);
        expect(polygon.pixelCount).toBeGreaterThan(0);
        expect(polygon.rings.length).toBeGreaterThanOrEqual(1);

        for (const ring of polygon.rings) {
          expect(ring.length).toBeGreaterThanOrEqual(4);
          expect(ring[0]).toEqual(ring[ring.length - 1]);
          for (const [latitude, longitude] of ring) {
            expect(Number.isFinite(latitude)).toBe(true);
            expect(Number.isFinite(longitude)).toBe(true);
            expect(latitude).toBeGreaterThanOrEqual(south);
            expect(latitude).toBeLessThanOrEqual(north);
            expect(longitude).toBeGreaterThanOrEqual(west);
            expect(longitude).toBeLessThanOrEqual(east);
          }
        }

        if (layer.id === 'genangan') {
          expect(polygon.population).toBeTypeOf('number');
          expect(polygon.population).toBeGreaterThanOrEqual(0);
        } else {
          expect(polygon.population).toBeUndefined();
        }
      });
    }

    expect(ids.size).toBe(918);
  });

  it('preserves the source ring holes instead of filling them', () => {
    const holeCounts = Object.fromEntries(
      dataset.layers.map((layer) => [
        layer.id,
        layer.polygons.reduce(
          (total, polygon) => total + polygon.rings.length - 1,
          0,
        ),
      ]),
    );
    expect(holeCounts).toEqual({ genangan: 50, pertanian: 51, permukiman: 0 });

    const withHoles = getCaseStudyPolygon(dataset, {
      layerId: 'genangan',
      polygonId: 'genangan-275',
    });
    expect(withHoles?.polygon.rings).toHaveLength(9); // one outer + eight holes
  });

  it('keeps the stored geodesic areas consistent with the coordinates', () => {
    for (const layer of dataset.layers) {
      for (const polygon of layer.polygons) {
        expect(polygon.areaHa).toBeCloseTo(geodesicAreaHa(polygon), 4);
      }
    }
  });

  it('computes headline totals from the bundled geometry and attributes', () => {
    const summary = getCaseStudySummary(dataset);
    expect(summary.layerCount).toBe(3);
    expect(summary.polygonCount).toBe(918);
    expect(summary.floodedAreaHa).toBeCloseTo(436.2309, 4);
    expect(summary.agricultureAreaHa).toBeCloseTo(430.8423, 4);
    expect(summary.settlementAreaHa).toBeCloseTo(3.2337, 4);
    expect(summary.estimatedPopulation).toBeCloseTo(426.865976, 5);
    expect(sumCaseStudyAreaHa(dataset.layers[0])).toBe(
      summary.floodedAreaHa,
    );
  });

  it('resolves layers, polygons, display names and camera helpers safely', () => {
    const flood = getCaseStudyLayer(dataset, 'genangan');
    const polygon = flood?.polygons[274];
    expect(flood).not.toBeNull();
    expect(polygon?.id).toBe('genangan-275');
    if (!flood || !polygon) throw new Error('contoh poligon tidak ditemukan');

    expect(getCaseStudyPolygonName(flood, polygon)).toBe('Genangan #275');
    expect(
      getCaseStudyPolygon(dataset, {
        layerId: 'genangan',
        polygonId: 'genangan-275',
      })?.polygon.id,
    ).toBe('genangan-275');
    expect(getCaseStudyPolygon(dataset, null)).toBeNull();
    expect(
      getCaseStudyPolygon(dataset, {
        layerId: 'tidak-ada',
        polygonId: 'genangan-275',
      }),
    ).toBeNull();
    expect(getCaseStudyLayer(dataset, 'tidak-ada')).toBeNull();

    const center = getCaseStudyPolygonCenter(polygon);
    expect(center.latitude).toBeGreaterThanOrEqual(dataset.bounds.south);
    expect(center.latitude).toBeLessThanOrEqual(dataset.bounds.north);
    expect(center.longitude).toBeGreaterThanOrEqual(dataset.bounds.west);
    expect(center.longitude).toBeLessThanOrEqual(dataset.bounds.east);
    expect(getCaseStudyPolygonFocusZoom(polygon)).toBe(13);
    expect(
      getCaseStudyPolygonFocusZoom({ ...polygon, areaHa: 150 }),
    ).toBe(12);
    expect(getCaseStudyPolygonFocusZoom({ ...polygon, areaHa: 2 })).toBe(15);
    expect(getCaseStudyPolygonFocusZoom({ ...polygon, areaHa: 0.2 })).toBe(16);

    const datasetCenter = getCaseStudyCenter(dataset);
    expect(datasetCenter.latitude).toBeCloseTo(-7.6822818, 6);
    expect(datasetCenter.longitude).toBeCloseTo(110.81839355, 6);
  });
});
