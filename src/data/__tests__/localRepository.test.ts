import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * In-memory stand-in for AsyncStorage. The module is mocked so the repository
 * exercises its real default-storage path under Node/Vitest (no react-native
 * runtime needed), and tests can inject failures with `mockImplementationOnce`.
 */
const memory = vi.hoisted(() => {
  const store = new Map<string, string>();
  const getItem = vi.fn(
    async (key: string): Promise<string | null> => store.get(key) ?? null,
  );
  const setItem = vi.fn(async (key: string, value: string): Promise<void> => {
    store.set(key, value);
  });
  const removeItem = vi.fn(async (key: string): Promise<void> => {
    store.delete(key);
  });
  const clear = vi.fn(async (): Promise<void> => {
    store.clear();
  });
  return { store, getItem, setItem, removeItem, clear };
});

vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: memory,
}));

import type { MapFeature, PointFeature, PolylineFeature } from '../../domain/feature';
import { STORAGE_KEYS, type RepositorySnapshot } from '../contracts';
import {
  LocalFeatureRepository,
  parseStoredFeatures,
  type KeyValueStorage,
} from '../localRepository';

const CREATED = 1_700_000_000_000;
const UPDATED = 1_700_000_100_000;
const A = { latitude: -7.7713, longitude: 110.3778 };
const B = { latitude: -7.78, longitude: 110.38 };
const C = { latitude: -7.79, longitude: 110.39 };

function makePoint(id: string, overrides: Partial<PointFeature> = {}): PointFeature {
  return {
    id,
    type: 'point',
    name: `Titik ${id}`,
    color: 'clay',
    createdAt: CREATED,
    updatedAt: UPDATED,
    coordinate: A,
    ...overrides,
  };
}

function makePolyline(
  id: string,
  overrides: Partial<PolylineFeature> = {},
): PolylineFeature {
  return {
    id,
    type: 'polyline',
    name: `Garis ${id}`,
    color: 'forest',
    createdAt: CREATED,
    updatedAt: UPDATED,
    coordinates: [A, B, C],
    ...overrides,
  };
}

function collect(repo: LocalFeatureRepository): {
  snapshots: RepositorySnapshot[];
  errors: Error[];
  unsubscribe: () => void;
} {
  const snapshots: RepositorySnapshot[] = [];
  const errors: Error[] = [];
  const unsubscribe = repo.subscribe(
    (snapshot) => {
      snapshots.push(snapshot);
    },
    (error) => {
      errors.push(error);
    },
  );
  return { snapshots, errors, unsubscribe };
}

function seed(features: unknown): void {
  memory.store.set(STORAGE_KEYS.features, JSON.stringify(features));
}

function storedFeatures(): MapFeature[] {
  const serialized = memory.store.get(STORAGE_KEYS.features);
  return serialized === undefined ? [] : (JSON.parse(serialized) as MapFeature[]);
}

beforeEach(() => {
  memory.store.clear();
  memory.getItem.mockClear();
  memory.setItem.mockClear();
  memory.removeItem.mockClear();
  memory.clear.mockClear();
});

describe('LocalFeatureRepository — mode and initial load', () => {
  it('has local mode and emits cached drafts with connected: false', async () => {
    const repo = new LocalFeatureRepository();
    expect(repo.mode).toBe('local');

    const { snapshots, errors, unsubscribe } = collect(repo);
    await repo.whenReady();

    expect(snapshots.at(-1)).toEqual({ features: [], connected: false });
    expect(snapshots.every((snapshot) => snapshot.connected === false)).toBe(true);
    expect(errors).toEqual([]);
    expect(memory.getItem).toHaveBeenCalledWith(STORAGE_KEYS.features);
    unsubscribe();
  });

  it('loads persisted drafts, drops malformed entries and sorts newest-updated first', async () => {
    seed([
      makePoint('ftr_old', { updatedAt: 100 }),
      { type: 'polygon', coordinates: [A, B] }, // invalid: needs 3 vertices
      makePolyline('ftr_new', { updatedAt: 300 }),
      'garbage',
      null,
      makePoint('bad/id'),
    ]);

    const repo = new LocalFeatureRepository();
    const { snapshots, errors, unsubscribe } = collect(repo);
    await repo.whenReady();

    expect(snapshots.at(-1)).toEqual({
      features: [
        makePolyline('ftr_new', { updatedAt: 300 }),
        makePoint('ftr_old', { updatedAt: 100 }),
      ],
      connected: false,
    });
    expect(errors).toEqual([]);
    // Loading must not rewrite storage.
    expect(memory.setItem).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('loads an object-of-records shape and uses keys as ids', async () => {
    seed({
      ftr_from_key: {
        type: 'point',
        name: '  Dari RTDB  ',
        color: 'amber',
        createdAt: CREATED,
        updatedAt: UPDATED,
        coordinate: A,
      },
    });

    const repo = new LocalFeatureRepository();
    const { snapshots, unsubscribe } = collect(repo);
    await repo.whenReady();

    expect(snapshots.at(-1)?.features).toEqual([
      {
        id: 'ftr_from_key',
        type: 'point',
        name: 'Dari RTDB',
        color: 'amber',
        createdAt: CREATED,
        updatedAt: UPDATED,
        coordinate: A,
      },
    ]);
    unsubscribe();
  });

  it.each([
    ['corrupt JSON', '{not valid json'],
    ['a JSON primitive', '42'],
    ['an unrelated object', JSON.stringify({ hello: 'world' })],
    ['array of junk', JSON.stringify([1, 'x', null, { type: 'nope' }])],
  ])('tolerates %s: empty drafts, no error, still writable', async (_label, raw) => {
    memory.store.set(STORAGE_KEYS.features, raw);

    const repo = new LocalFeatureRepository();
    const { snapshots, errors, unsubscribe } = collect(repo);
    await repo.whenReady();

    expect(snapshots.at(-1)).toEqual({ features: [], connected: false });
    expect(errors).toEqual([]);

    // The next write repairs the corrupt storage.
    await repo.upsert(makePoint('ftr_repaired'));
    expect(storedFeatures().map((feature) => feature.id)).toEqual(['ftr_repaired']);
    expect(repo.getSnapshot().features.map((feature) => feature.id)).toEqual([
      'ftr_repaired',
    ]);
    unsubscribe();
  });
});

describe('LocalFeatureRepository — upsert', () => {
  it('normalizes, persists, sorts and notifies every listener', async () => {
    const repo = new LocalFeatureRepository();
    const first = collect(repo);
    const second = collect(repo);
    await repo.whenReady();

    const dirty = {
      ...makePoint('ftr_ui_1'),
      name: '  Kantor  ',
      color: 'neon',
    } as unknown as MapFeature;
    await repo.upsert(dirty);

    const expected = { ...makePoint('ftr_ui_1'), name: 'Kantor', color: 'clay' };
    expect(first.snapshots.at(-1)).toEqual({ features: [expected], connected: false });
    expect(second.snapshots.at(-1)).toEqual({ features: [expected], connected: false });
    // Each listener gets its own snapshot array.
    expect(first.snapshots.at(-1)?.features).not.toBe(second.snapshots.at(-1)?.features);
    expect(storedFeatures()).toEqual([expected]);

    first.unsubscribe();
    second.unsubscribe();
  });

  it('replaces a feature with the same id and re-sorts by updatedAt', async () => {
    const repo = new LocalFeatureRepository();
    await repo.whenReady();

    await repo.upsert(makePoint('ftr_a', { updatedAt: 100 }));
    await repo.upsert(makePolyline('ftr_b', { updatedAt: 200 }));
    expect(repo.getSnapshot().features.map((feature) => feature.id)).toEqual([
      'ftr_b',
      'ftr_a',
    ]);

    await repo.upsert(makePoint('ftr_a', { name: 'Diperbarui', updatedAt: 300 }));

    const features = repo.getSnapshot().features;
    expect(features.map((feature) => feature.id)).toEqual(['ftr_a', 'ftr_b']);
    expect(features).toHaveLength(2);
    expect(features[0].name).toBe('Diperbarui');
    expect(storedFeatures()).toHaveLength(2);
  });

  it('rejects invalid runtime input without touching storage or state', async () => {
    const repo = new LocalFeatureRepository();
    await repo.whenReady();
    await repo.upsert(makePoint('ftr_base'));
    const before = repo.getSnapshot();
    const writesBefore = memory.setItem.mock.calls.length;

    const invalid = {
      ...makePoint('ftr_bad'),
      coordinate: { latitude: 999, longitude: 0 },
    } as unknown as MapFeature;

    await expect(repo.upsert(invalid)).rejects.toThrow(/Fitur tidak valid/);
    expect(repo.getSnapshot()).toEqual(before);
    expect(memory.setItem.mock.calls.length).toBe(writesBefore);
    expect(storedFeatures().map((feature) => feature.id)).toEqual(['ftr_base']);
  });

  it('serializes concurrent writes so no update is lost', async () => {
    const repo = new LocalFeatureRepository();
    const originalSetItem = memory.setItem.getMockImplementation();
    let inFlight = 0;
    let maxInFlight = 0;

    memory.setItem.mockImplementation(async (key: string, value: string) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 3));
      memory.store.set(key, value);
      inFlight -= 1;
    });

    const features = Array.from({ length: 15 }, (_, index) =>
      makePoint(`ftr_c_${String(index).padStart(2, '0')}`, {
        updatedAt: 1_000 + index,
      }),
    );

    try {
      await Promise.all(features.map((feature) => repo.upsert(feature)));
    } finally {
      if (originalSetItem) memory.setItem.mockImplementation(originalSetItem);
    }

    expect(maxInFlight).toBe(1);
    const persisted = storedFeatures();
    expect(persisted).toHaveLength(15);
    expect(persisted.map((feature) => feature.id)).toEqual(
      [...features].reverse().map((feature) => feature.id),
    );
    expect(repo.getSnapshot().features).toHaveLength(15);
  });

  it('surfaces write failures, keeps state consistent, and keeps the queue usable', async () => {
    const repo = new LocalFeatureRepository();
    const { snapshots, errors, unsubscribe } = collect(repo);
    await repo.whenReady();
    await repo.upsert(makePoint('ftr_base'));

    const before = repo.getSnapshot();
    const snapshotCountBefore = snapshots.length;
    memory.setItem.mockImplementationOnce(async () => {
      throw new Error('QuotaExceededError');
    });

    await expect(repo.upsert(makePoint('ftr_new'))).rejects.toThrow(
      /Gagal menyimpan draf lokal ke penyimpanan perangkat: QuotaExceededError/,
    );

    expect(repo.getSnapshot()).toEqual(before);
    expect(snapshots).toHaveLength(snapshotCountBefore);
    expect(errors).toEqual([]);
    expect(storedFeatures().map((feature) => feature.id)).toEqual(['ftr_base']);

    // A failed write must not poison the serialized queue.
    await repo.upsert(makePoint('ftr_after_failure'));
    expect(repo.getSnapshot().features.map((feature) => feature.id)).toEqual([
      'ftr_after_failure',
      'ftr_base',
    ]);
    unsubscribe();
  });
});

describe('LocalFeatureRepository — remove', () => {
  it('removes an existing feature and persists the result', async () => {
    const repo = new LocalFeatureRepository();
    const { snapshots, unsubscribe } = collect(repo);
    await repo.whenReady();
    await repo.upsert(makePoint('ftr_a', { updatedAt: 100 }));
    await repo.upsert(makePolyline('ftr_b', { updatedAt: 200 }));

    await repo.remove('ftr_a');

    expect(repo.getSnapshot().features.map((feature) => feature.id)).toEqual(['ftr_b']);
    expect(storedFeatures().map((feature) => feature.id)).toEqual(['ftr_b']);
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_b']);
    unsubscribe();
  });

  it('resolves for an unknown id without writing or emitting', async () => {
    const repo = new LocalFeatureRepository();
    const { snapshots, unsubscribe } = collect(repo);
    await repo.whenReady();
    await repo.upsert(makePoint('ftr_a'));
    const snapshotCount = snapshots.length;
    const writes = memory.setItem.mock.calls.length;

    await expect(repo.remove('ftr_missing')).resolves.toBeUndefined();

    expect(snapshots).toHaveLength(snapshotCount);
    expect(memory.setItem.mock.calls.length).toBe(writes);
    expect(repo.getSnapshot().features.map((feature) => feature.id)).toEqual(['ftr_a']);
    unsubscribe();
  });

  it('rejects unsafe ids without writing', async () => {
    const repo = new LocalFeatureRepository();
    const { errors, unsubscribe } = collect(repo);
    await repo.whenReady();

    for (const id of ['', '   ', 'bad/id', '../x', 'bad.id', 'bad id', 'a'.repeat(129)]) {
      await expect(repo.remove(id)).rejects.toThrow(/Id fitur tidak valid/);
    }
    expect(memory.setItem).not.toHaveBeenCalled();
    expect(errors).toEqual([]);
    unsubscribe();
  });

  it('surfaces storage failures during remove and keeps the feature', async () => {
    const repo = new LocalFeatureRepository();
    await repo.whenReady();
    await repo.upsert(makePoint('ftr_a'));

    memory.setItem.mockImplementationOnce(async () => {
      throw new Error('Disk full');
    });

    await expect(repo.remove('ftr_a')).rejects.toThrow(
      /Gagal menyimpan draf lokal ke penyimpanan perangkat: Disk full/,
    );
    expect(repo.getSnapshot().features.map((feature) => feature.id)).toEqual(['ftr_a']);
    expect(storedFeatures().map((feature) => feature.id)).toEqual(['ftr_a']);
  });
});

describe('LocalFeatureRepository — read failures and listeners', () => {
  it('reports storage read failures via onError and still emits an empty snapshot', async () => {
    memory.getItem.mockImplementationOnce(async () => {
      throw new Error('Storage unavailable');
    });

    const repo = new LocalFeatureRepository();
    const { snapshots, errors, unsubscribe } = collect(repo);
    await repo.whenReady();

    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(Error);
    expect(errors[0].message).toContain('Gagal membaca draf lokal');
    expect(errors[0].message).toContain('Storage unavailable');
    expect(snapshots.at(-1)).toEqual({ features: [], connected: false });

    // Still usable: the next write repairs the storage.
    await repo.upsert(makePoint('ftr_after_read_error'));
    expect(storedFeatures().map((feature) => feature.id)).toEqual([
      'ftr_after_read_error',
    ]);
    expect(errors).toHaveLength(1);
    unsubscribe();
  });

  it('stops notifying an unsubscribed listener while others keep receiving', async () => {
    const repo = new LocalFeatureRepository();
    const first = collect(repo);
    const second = collect(repo);
    await repo.whenReady();

    first.unsubscribe();
    first.unsubscribe(); // idempotent
    const frozenCount = first.snapshots.length;

    await repo.upsert(makePoint('ftr_x'));

    expect(first.snapshots).toHaveLength(frozenCount);
    expect(second.snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_x']);
    second.unsubscribe();
  });

  it('delivers the cached snapshot synchronously to a late subscriber', async () => {
    const repo = new LocalFeatureRepository();
    await repo.whenReady();
    await repo.upsert(makePoint('ftr_x'));

    const late = collect(repo);

    expect(late.snapshots).toHaveLength(1);
    expect(late.snapshots[0]).toEqual({
      features: [makePoint('ftr_x')],
      connected: false,
    });
    late.unsubscribe();
  });

  it('isolates exceptions thrown by a UI listener', async () => {
    const repo = new LocalFeatureRepository();
    const seen: string[] = [];
    const errors: Error[] = [];

    const throwingUnsubscribe = repo.subscribe(
      () => {
        throw new Error('UI boom');
      },
      () => undefined,
    );
    const unsubscribe = repo.subscribe(
      (snapshot) => seen.push(...snapshot.features.map((feature) => feature.id)),
      (error) => errors.push(error),
    );

    await repo.whenReady();
    await repo.upsert(makePoint('ftr_x'));

    expect(seen).toEqual(['ftr_x']);
    expect(errors).toEqual([]);
    expect(storedFeatures().map((feature) => feature.id)).toEqual(['ftr_x']);

    throwingUnsubscribe();
    unsubscribe();
  });

  it('reads drafts persisted by an earlier repository instance', async () => {
    const writer = new LocalFeatureRepository();
    await writer.whenReady();
    await writer.upsert(makePolyline('ftr_persisted'));

    const reader = new LocalFeatureRepository();
    const { snapshots, unsubscribe } = collect(reader);
    await reader.whenReady();

    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual([
      'ftr_persisted',
    ]);
    unsubscribe();
  });

  it('supports injected storage and a custom storage key', async () => {
    const backing = new Map<string, string>();
    const injected = {
      getItem: vi.fn(async (key: string) => backing.get(key) ?? null),
      setItem: vi.fn(async (key: string, value: string) => {
        backing.set(key, value);
      }),
    } satisfies KeyValueStorage;

    const repo = new LocalFeatureRepository({
      storage: injected,
      storageKey: 'custom:key',
    });
    const { snapshots, unsubscribe } = collect(repo);
    await repo.whenReady();
    await repo.upsert(makePoint('ftr_injected'));

    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual([
      'ftr_injected',
    ]);
    expect(injected.setItem).toHaveBeenCalledTimes(1);
    expect(injected.setItem.mock.calls[0]?.[0]).toBe('custom:key');
    const serialized = injected.setItem.mock.calls[0]?.[1] ?? '';
    expect(JSON.parse(serialized)).toEqual([makePoint('ftr_injected')]);
    expect(memory.setItem).not.toHaveBeenCalled();
    expect(backing.has(STORAGE_KEYS.features)).toBe(false);
    unsubscribe();
  });
});

describe('parseStoredFeatures', () => {
  it('returns an empty list for blank or unreadable content', () => {
    expect(parseStoredFeatures(null)).toEqual([]);
    expect(parseStoredFeatures('')).toEqual([]);
    expect(parseStoredFeatures('   ')).toEqual([]);
    expect(parseStoredFeatures('{oops')).toEqual([]);
    expect(parseStoredFeatures('"a string"')).toEqual([]);
    expect(parseStoredFeatures('null')).toEqual([]);
  });

  it('normalizes and sorts valid arrays and keyed objects', () => {
    const array = parseStoredFeatures(
      JSON.stringify([
        makePoint('ftr_old', { updatedAt: 10 }),
        { bogus: true },
        makePolyline('ftr_new', { updatedAt: 20 }),
      ]),
    );
    expect(array.map((feature) => feature.id)).toEqual(['ftr_new', 'ftr_old']);
    expect(array[0]).toEqual(makePolyline('ftr_new', { updatedAt: 20 }));

    const keyed = parseStoredFeatures(
      JSON.stringify({
        ftr_key: { type: 'point', coordinate: A, createdAt: 1, updatedAt: 2 },
      }),
    );
    expect(keyed).toHaveLength(1);
    expect(keyed[0]).toMatchObject({
      id: 'ftr_key',
      name: 'Titik',
      color: 'clay',
      type: 'point',
      coordinate: A,
    });
  });
});
