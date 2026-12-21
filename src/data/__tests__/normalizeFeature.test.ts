import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  FEATURE_TYPE_META,
  MAX_FEATURE_DESCRIPTION_LENGTH,
  type MapFeature,
  type PointFeature,
} from '../../domain/feature';
import { createFeatureId } from '../../lib/id';
import {
  MAX_FEATURE_NAME_LENGTH,
  isSafeFeatureId,
  normalizeFeatureDescription,
  normalizeFeature,
  normalizeFeatures,
  sortFeatures,
} from '../normalizeFeature';

const CREATED = 1_700_000_000_000;
const UPDATED = 1_700_000_100_000;
const NOW = 1_800_000_000_000;

const A = { latitude: -7.7713, longitude: 110.3778 };
const B = { latitude: -7.78, longitude: 110.38 };
const C = { latitude: -7.79, longitude: 110.39 };
const D = { latitude: -7.8, longitude: 110.4 };

type Raw = Record<string, unknown>;

function makePoint(overrides: Raw = {}): Raw {
  return {
    id: 'ftr_point_1',
    type: 'point',
    name: 'Kantor Kelurahan',
    color: 'clay',
    createdAt: CREATED,
    updatedAt: UPDATED,
    coordinate: A,
    ...overrides,
  };
}

function makePolyline(overrides: Raw = {}): Raw {
  return {
    id: 'ftr_line_1',
    type: 'polyline',
    name: 'Rute Utama',
    color: 'forest',
    createdAt: CREATED,
    updatedAt: UPDATED,
    coordinates: [A, B],
    ...overrides,
  };
}

function makePolygon(overrides: Raw = {}): Raw {
  return {
    id: 'ftr_area_1',
    type: 'polygon',
    name: 'Area Kampus',
    color: 'ocean',
    createdAt: CREATED,
    updatedAt: UPDATED,
    coordinates: [A, B, C],
    ...overrides,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('normalizeFeature — valid records', () => {
  it('normalizes a point and strips unknown fields', () => {
    const raw = {
      ...makePoint(),
      extra: 'ignored',
      coordinate: { ...A, altitude: 120 },
    };

    const feature = normalizeFeature(raw);

    expect(feature).toEqual({
      id: 'ftr_point_1',
      name: 'Kantor Kelurahan',
      color: 'clay',
      createdAt: CREATED,
      updatedAt: UPDATED,
      type: 'point',
      coordinate: A,
    });
    expect(feature).not.toHaveProperty('extra');
    expect((feature as { coordinate: object }).coordinate).not.toHaveProperty('altitude');
    // Input is never mutated.
    expect(raw).toHaveProperty('extra');
    expect(raw.coordinate).toHaveProperty('altitude');
  });

  it('normalizes valid polylines and polygons, keeping vertex order', () => {
    const line = normalizeFeature(makePolyline({ coordinates: [A, B, C] }));
    const area = normalizeFeature(makePolygon({ coordinates: [A, B, C, D] }));

    expect(line).toEqual({
      id: 'ftr_line_1',
      name: 'Rute Utama',
      color: 'forest',
      createdAt: CREATED,
      updatedAt: UPDATED,
      type: 'polyline',
      coordinates: [A, B, C],
    });
    expect(area).toEqual({
      id: 'ftr_area_1',
      name: 'Area Kampus',
      color: 'ocean',
      createdAt: CREATED,
      updatedAt: UPDATED,
      type: 'polygon',
      coordinates: [A, B, C, D],
    });
  });

  it('trims and collapses whitespace in names', () => {
    const feature = normalizeFeature(makePoint({ name: '  Taman\n  Kota\tUGM  ' }));
    expect(feature?.name).toBe('Taman Kota UGM');
  });

  it('truncates very long names to the limit without trailing whitespace', () => {
    const feature = normalizeFeature(
      makePoint({ name: 'kata '.repeat(80) }),
      // Name is long enough to be truncated.
    );

    expect(feature).not.toBeNull();
    expect(feature!.name.length).toBeLessThanOrEqual(MAX_FEATURE_NAME_LENGTH);
    expect(feature!.name.length).toBeGreaterThan(100);
    expect(feature!.name.endsWith(' ')).toBe(false);
    expect(feature!.name.startsWith('kata kata')).toBe(true);

    const exact = 'a'.repeat(MAX_FEATURE_NAME_LENGTH);
    expect(normalizeFeature(makePoint({ name: exact }))?.name).toBe(exact);
  });

  it('keeps valid palette colors and replaces unknown colors with the type default', () => {
    expect(normalizeFeature(makePoint({ color: 'plum' }))?.color).toBe('plum');
    expect(normalizeFeature(makePoint({ color: 'neon' }))?.color).toBe(
      FEATURE_TYPE_META.point.defaultColor,
    );
    expect(normalizeFeature(makePoint({ color: undefined }))?.color).toBe('clay');
    expect(normalizeFeature(makePolyline({ color: '#ff0000' }))?.color).toBe(
      FEATURE_TYPE_META.polyline.defaultColor,
    );
    expect(normalizeFeature(makePolygon({ color: 42 }))?.color).toBe(
      FEATURE_TYPE_META.polygon.defaultColor,
    );
    expect(normalizeFeature(makePolygon({ color: 'forest' }))?.color).toBe('forest');
  });

  it('falls back to the type label when the name is missing, blank, or not a string', () => {
    expect(normalizeFeature(makePoint({ name: undefined }))?.name).toBe('Titik');
    expect(normalizeFeature(makePoint({ name: '   ' }))?.name).toBe('Titik');
    expect(normalizeFeature(makePoint({ name: 42 }))?.name).toBe('Titik');
    expect(normalizeFeature(makePolyline({ name: null }))?.name).toBe('Garis');
    expect(normalizeFeature(makePolygon({ name: '\n\t' }))?.name).toBe('Area');
  });
});

describe('normalizeFeature — validation and recovery', () => {
  it('rejects invalid types and non-object input without throwing', () => {
    const invalid: unknown[] = [
      null,
      undefined,
      0,
      NaN,
      '',
      'point',
      true,
      [],
      () => undefined,
      { id: 'ftr_x' },
      { ...makePoint(), type: 'circle' },
      { ...makePoint(), type: undefined },
    ];

    for (const value of invalid) {
      expect(normalizeFeature(value)).toBeNull();
    }
  });

  it.each([
    ['missing coordinate object', { coordinate: undefined }],
    ['null coordinate', { coordinate: null }],
    ['empty coordinate', { coordinate: {} }],
    ['NaN latitude', { coordinate: { latitude: NaN, longitude: 110 } }],
    ['Infinity longitude', { coordinate: { latitude: -7.7, longitude: Infinity } }],
    ['latitude above 90', { coordinate: { latitude: 90.0001, longitude: 110 } }],
    ['longitude below -180', { coordinate: { latitude: -7.7, longitude: -180.0001 } }],
    ['string latitude', { coordinate: { latitude: '-7.7', longitude: 110 } }],
    ['missing longitude', { coordinate: { latitude: -7.7 } }],
    ['array coordinate', { coordinate: [A.latitude, A.longitude] }],
  ])('rejects a point with %s', (_label, overrides) => {
    expect(normalizeFeature(makePoint(overrides))).toBeNull();
  });

  it('accepts boundary and zero coordinates', () => {
    for (const coordinate of [
      { latitude: 90, longitude: 180 },
      { latitude: -90, longitude: -180 },
      { latitude: 0, longitude: 0 },
      { latitude: -7.7713, longitude: 110.3778 },
    ]) {
      const feature = normalizeFeature(makePoint({ coordinate }));
      expect(feature?.type).toBe('point');
      expect(feature && feature.type === 'point' ? feature.coordinate : null).toEqual(
        coordinate,
      );
    }
  });

  it('accepts a legacy point stored as coordinates[0]', () => {
    const feature = normalizeFeature(
      makePoint({ coordinate: undefined, coordinates: [A] }),
    );

    expect(feature?.type).toBe('point');
    expect(feature && feature.type === 'point' ? feature.coordinate : null).toEqual(A);
  });

  it('enforces the minimum vertex count for every type', () => {
    // Polyline needs 2 vertices.
    expect(normalizeFeature(makePolyline({ coordinates: [] }))).toBeNull();
    expect(normalizeFeature(makePolyline({ coordinates: [A] }))).toBeNull();
    expect(normalizeFeature(makePolyline({ coordinates: [A, B] }))).not.toBeNull();
    expect(normalizeFeature(makePolyline({ coordinates: undefined }))).toBeNull();
    expect(normalizeFeature(makePolyline({ coordinates: 'nope' }))).toBeNull();

    // Polygon needs 3 vertices.
    expect(normalizeFeature(makePolygon({ coordinates: [A, B] }))).toBeNull();
    expect(normalizeFeature(makePolygon({ coordinates: [A, B, C] }))).not.toBeNull();
  });

  it('drops unusable vertices and keeps the feature only if enough remain', () => {
    const line = normalizeFeature(
      makePolyline({
        coordinates: [A, { latitude: 999, longitude: 0 }, null, 'x', B, { latitude: -7.8 }],
      }),
    );
    expect(line?.type).toBe('polyline');
    expect(line && line.type === 'polyline' ? line.coordinates : []).toEqual([A, B]);

    // Drops the NaN vertex, leaving only 2 of the required 3 for a polygon.
    expect(
      normalizeFeature(
        makePolygon({ coordinates: [A, { latitude: NaN, longitude: 0 }, B] }),
      ),
    ).toBeNull();

    const area = normalizeFeature(
      makePolygon({ coordinates: [A, 'bad', B, C, { latitude: 91, longitude: 0 }] }),
    );
    expect(area?.type).toBe('polygon');
    expect(area && area.type === 'polygon' ? area.coordinates : []).toEqual([A, B, C]);
  });

  it('restores index order for RTDB object-shaped coordinate lists', () => {
    const line = normalizeFeature(
      makePolyline({ coordinates: { '2': C, '0': A, '1': B } }),
    );
    expect(line?.type).toBe('polyline');
    expect(line && line.type === 'polyline' ? line.coordinates : []).toEqual([A, B, C]);

    const area = normalizeFeature(
      makePolygon({ coordinates: { '0': A, '1': B, '2': C } }),
    );
    expect(area?.type).toBe('polygon');

    // Non-index keys are not a vertex list.
    expect(normalizeFeature(makePolyline({ coordinates: { a: A, b: B } }))).toBeNull();
  });
});

describe('normalizeFeature — ids', () => {
  it('treats a non-numeric RTDB key as the authoritative id', () => {
    const feature = normalizeFeature(makePoint({ id: 'ftr_embedded' }), {
      key: 'ftr_from_key',
    });
    expect(feature?.id).toBe('ftr_from_key');
  });

  it('prefers the embedded id for numeric keys (legacy arrays) and falls back to the index', () => {
    expect(
      normalizeFeature(makePoint({ id: 'ftr_embedded' }), { key: '0' })?.id,
    ).toBe('ftr_embedded');
    expect(normalizeFeature(makePoint({ id: undefined }), { key: '3' })?.id).toBe('3');
  });

  it('falls back to the embedded id when the RTDB key is unsafe', () => {
    expect(
      normalizeFeature(makePoint({ id: 'ftr_ok' }), { key: 'bad/key' })?.id,
    ).toBe('ftr_ok');
    expect(normalizeFeature(makePoint({ id: 'ftr_ok' }), { key: '' })?.id).toBe('ftr_ok');
    expect(normalizeFeature(makePoint({ id: 'ftr_ok' }), { key: 'bad key' })?.id).toBe(
      'ftr_ok',
    );
  });

  it('rejects records with no safe id', () => {
    for (const id of [
      undefined,
      null,
      42,
      '',
      'bad/id',
      'bad.id',
      'bad#id',
      'bad$id',
      'bad[id]',
      'with space',
      ' leading',
      'trailing ',
      'ümlaut',
      'x'.repeat(129),
    ]) {
      expect(normalizeFeature(makePoint({ id }))).toBeNull();
    }

    expect(normalizeFeature(makePoint({ id: 'a'.repeat(128) }))?.id).toBe('a'.repeat(128));
  });

  it('isSafeFeatureId accepts generated ids and RTDB-safe tokens only', () => {
    expect(isSafeFeatureId('ftr_abc_123')).toBe(true);
    expect(isSafeFeatureId('A')).toBe(true);
    expect(isSafeFeatureId('0')).toBe(true);
    expect(isSafeFeatureId('a-b_c')).toBe(true);
    expect(isSafeFeatureId('a'.repeat(128))).toBe(true);
    expect(isSafeFeatureId(createFeatureId())).toBe(true);

    for (const value of [
      '',
      'a'.repeat(129),
      'a/b',
      'a.b',
      'a#b',
      'a$b',
      'a[b]',
      'a b',
      ' a',
      'a ',
      'ümlaut',
      null,
      undefined,
      42,
      {},
    ]) {
      expect(isSafeFeatureId(value)).toBe(false);
    }
  });
});

describe('normalizeFeature — timestamps', () => {
  it('keeps numeric timestamps and converts numeric strings', () => {
    const numeric = normalizeFeature(makePoint());
    expect(numeric?.createdAt).toBe(CREATED);
    expect(numeric?.updatedAt).toBe(UPDATED);

    const strings = normalizeFeature(
      makePoint({ createdAt: '1700000000000', updatedAt: ' 1700000005000 ' }),
    );
    expect(strings?.createdAt).toBe(1_700_000_000_000);
    expect(strings?.updatedAt).toBe(1_700_000_005_000);
  });

  it('accepts zero as a numeric timestamp', () => {
    const feature = normalizeFeature(makePoint({ createdAt: 0, updatedAt: 0 }));
    expect(feature?.createdAt).toBe(0);
    expect(feature?.updatedAt).toBe(0);
  });

  it('derives a missing timestamp from the other one', () => {
    const noCreated = normalizeFeature(makePoint({ createdAt: undefined }));
    expect(noCreated?.createdAt).toBe(UPDATED);
    expect(noCreated?.updatedAt).toBe(UPDATED);

    const noUpdated = normalizeFeature(makePoint({ updatedAt: undefined }));
    expect(noUpdated?.createdAt).toBe(CREATED);
    expect(noUpdated?.updatedAt).toBe(CREATED);
  });

  it('falls back to the injected now when both timestamps are unusable', () => {
    const bad: unknown[] = [-1, NaN, Infinity, -Infinity, null, 'abc', '', {}, true];
    for (const value of bad) {
      const feature = normalizeFeature(
        makePoint({ createdAt: value, updatedAt: value }),
        { now: NOW },
      );
      expect(feature?.createdAt, `createdAt for ${String(value)}`).toBe(NOW);
      expect(feature?.updatedAt, `updatedAt for ${String(value)}`).toBe(NOW);
    }

    const onlyCreatedBad = normalizeFeature(
      makePoint({ createdAt: 'nope', updatedAt: UPDATED }),
      { now: NOW },
    );
    expect(onlyCreatedBad?.createdAt).toBe(UPDATED);

    const onlyUpdatedBad = normalizeFeature(
      makePoint({ createdAt: CREATED, updatedAt: null }),
      { now: NOW },
    );
    expect(onlyUpdatedBad?.createdAt).toBe(CREATED);
    expect(onlyUpdatedBad?.updatedAt).toBe(CREATED);
  });

  it('uses Date.now() when no now is injected', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(NOW));

    const feature = normalizeFeature(
      makePoint({ createdAt: undefined, updatedAt: undefined }),
    );
    expect(feature?.createdAt).toBe(NOW);
    expect(feature?.updatedAt).toBe(NOW);
  });
});

describe('normalizeFeatures — collections', () => {
  it('returns an empty list for missing or non-collection input', () => {
    for (const raw of [null, undefined, 0, 'text', true, () => undefined]) {
      expect(normalizeFeatures(raw)).toEqual([]);
    }
    expect(normalizeFeatures([])).toEqual([]);
    expect(normalizeFeatures({})).toEqual([]);
  });

  it('normalizes arrays, skips invalid entries and preserves input order', () => {
    const raw = [
      makePoint({ id: 'ftr_b', updatedAt: CREATED, name: '  B  ' }),
      { type: 'polygon', coordinates: [A, B] }, // invalid: needs 3 vertices
      'not a feature',
      null,
      makePolyline({ id: 'ftr_a', updatedAt: UPDATED }),
      makePoint({ id: 'bad/id' }),
    ];

    const features = normalizeFeatures(raw, { now: NOW });

    expect(features.map((feature) => feature.id)).toEqual(['ftr_b', 'ftr_a']);
    expect(features[0].name).toBe('B');
    expect(features[1].type).toBe('polyline');
  });

  it('normalizes an RTDB object-of-records so keys supply ids', () => {
    const raw: Raw = {
      ftr_key: {
        type: 'point',
        name: '  Dari RTDB  ',
        color: 'amber',
        createdAt: CREATED,
        updatedAt: UPDATED,
        coordinate: A,
      },
      ftr_mismatch: makePoint({ id: 'ftr_ignored', name: 'Mismatch' }),
      ftr_bad: { type: 'polygon', coordinates: [A, B] },
      ftr_not_object: 'oops',
      ftr_numeric_like: { type: 'point', coordinate: B }, // still a normal key
    };

    const features = normalizeFeatures(raw, { now: NOW });

    expect(features.map((feature) => feature.id)).toEqual([
      'ftr_key',
      'ftr_mismatch',
      'ftr_numeric_like',
    ]);
    expect(features[0]).toMatchObject({
      id: 'ftr_key',
      name: 'Dari RTDB',
      color: 'amber',
      createdAt: CREATED,
      updatedAt: UPDATED,
      type: 'point',
      coordinate: A,
    });
    expect(features[1].id).toBe('ftr_mismatch');
    expect(features[2]).toMatchObject({
      id: 'ftr_numeric_like',
      name: 'Titik',
      color: 'clay',
      createdAt: NOW,
      updatedAt: NOW,
    });
  });

  it('handles numeric-keyed RTDB objects (legacy arrays) and keeps embedded ids', () => {
    const raw: Raw = {
      '0': makePoint({ id: 'ftr_zero' }),
      '1': makePolyline({ id: undefined, name: undefined }),
      '2': 'garbage',
    };

    const features = normalizeFeatures(raw, { now: NOW });

    expect(features.map((feature) => feature.id)).toEqual(['ftr_zero', '1']);
    expect(features[1].type).toBe('polyline');
    expect(features[1].name).toBe('Garis');
  });

  it('accepts a single feature object', () => {
    const features = normalizeFeatures(makePoint(), { now: NOW });
    expect(features).toHaveLength(1);
    expect(features[0].id).toBe('ftr_point_1');
  });

  it('never mutates its input', () => {
    const raw = { ftr_a: makePoint({ id: 'ftr_a', name: '  A  ' }) };
    const snapshot = structuredClone(raw);

    normalizeFeatures(raw, { now: NOW });

    expect(raw).toEqual(snapshot);
  });

  it('never throws on arbitrary malformed values', () => {
    const weird: unknown[] = [
      null,
      undefined,
      NaN,
      Symbol('x'),
      10n,
      [],
      {},
      { type: 'point' },
      { type: 'polyline', coordinates: [null, 0, 'x', { latitude: 'a' }] },
      { type: 'polygon', coordinates: { '0': A, foo: B } },
      { type: 'point', id: 'ftr_ok', coordinate: A, createdAt: { nested: true } },
      { ftr_a: null, ftr_b: [], 123: 'x' },
    ];

    for (const value of weird) {
      expect(() => normalizeFeature(value)).not.toThrow();
      expect(() => normalizeFeatures(value, { now: NOW })).not.toThrow();
    }
  });
});

describe('feature descriptions (Keterangan)', () => {
  it('keeps a clean note on points, lines, and areas', () => {
    expect(
      normalizeFeature(makePoint({ description: '  Pos pantau banjir  ' })),
    ).toMatchObject({ description: 'Pos pantau banjir' });
    expect(
      normalizeFeature(makePolyline({ description: 'Jalur alternatif pagi' })),
    ).toMatchObject({ description: 'Jalur alternatif pagi' });
    expect(
      normalizeFeature(makePolygon({ description: 'Parkir motor mahasiswa' })),
    ).toMatchObject({ description: 'Parkir motor mahasiswa' });
  });

  it('omits the field when the note is missing, blank, or not a string', () => {
    const values: unknown[] = [undefined, null, '', '   \n\t  ', 42, {}, ['x']];

    for (const description of values) {
      const feature = normalizeFeature(makePoint({ description }));
      expect(feature).not.toBeNull();
      expect(feature).not.toHaveProperty('description');
      expect(normalizeFeatureDescription(description)).toBeUndefined();
    }
  });

  it('keeps line breaks but tidies runs of spaces and control characters', () => {
    const raw = '  Catatan  baris pertama\r\n\r\n\r\n  baris kedua\t\tbaris tiga\u0007  ';
    expect(normalizeFeature(makePolygon({ description: raw }))?.description).toBe(
      'Catatan baris pertama\n\nbaris kedua baris tiga',
    );
  });

  it('truncates very long notes to the limit without trailing whitespace', () => {
    const feature = normalizeFeature(makePolyline({ description: 'kata '.repeat(200) }));

    expect(feature).not.toBeNull();
    const note = feature?.description ?? '';
    expect(note.length).toBeLessThanOrEqual(MAX_FEATURE_DESCRIPTION_LENGTH);
    expect(note.length).toBeGreaterThan(MAX_FEATURE_DESCRIPTION_LENGTH - 10);
    expect(note.endsWith(' ')).toBe(false);

    const exact = 'b'.repeat(MAX_FEATURE_DESCRIPTION_LENGTH);
    expect(normalizeFeature(makePoint({ description: exact }))?.description).toBe(exact);
  });
});

describe('sortFeatures', () => {
  const point = (id: string, updatedAt: number, createdAt: number): PointFeature => ({
    id,
    name: id,
    color: 'clay',
    type: 'point',
    createdAt,
    updatedAt,
    coordinate: A,
  });

  it('sorts by updatedAt desc, then createdAt desc, then id asc without mutating input', () => {
    const input: PointFeature[] = [
      point('old', 100, 50),
      point('new', 300, 10),
      point('mid_b', 200, 20),
      point('mid_created', 200, 30),
      point('mid_a', 200, 20),
    ];
    const before = input.map((feature) => feature.id);

    const sorted = sortFeatures(input);

    expect(sorted.map((feature) => feature.id)).toEqual([
      'new',
      'mid_created',
      'mid_a',
      'mid_b',
      'old',
    ]);
    expect(sorted).not.toBe(input);
    expect(input.map((feature) => feature.id)).toEqual(before);
  });

  it('returns a new empty array for empty input', () => {
    const input: MapFeature[] = [];
    expect(sortFeatures(input)).toEqual([]);
    expect(sortFeatures(input)).not.toBe(input);
  });
});
