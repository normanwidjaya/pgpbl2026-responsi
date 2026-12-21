/**
 * Unit tests for FirebaseFeatureRepository against an in-memory fake of the
 * modular Realtime Database SDK. They cover listener wiring (features +
 * .info/connected), realtime updates, normalization, error propagation and
 * listener cleanup without any network access. The optional real-emulator
 * integration spec lives in firebaseRepository.emulator.integration.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Database } from 'firebase/database';
import type { MapFeature, PointFeature, PolylineFeature } from '../../domain/feature';
import type { RepositorySnapshot } from '../contracts';

const fake = vi.hoisted(() => {
  type Next = (snapshot: { val: () => unknown }) => void;
  type OnError = (error: Error) => void;

  interface Registration {
    path: string;
    next: Next;
    onError?: OnError;
    active: boolean;
  }

  interface FakeState {
    data: Record<string, unknown>;
    connected: boolean;
    registrations: Registration[];
    setCalls: Array<{ path: string; value: unknown }>;
    removeCalls: string[];
    refCalls: string[];
    failNextSet: Error | null;
    failNextRemove: Error | null;
    nextFeaturesReadError: Error | null;
    nextConnectedReadError: Error | null;
  }

  const state: FakeState = {
    data: {},
    connected: false,
    registrations: [],
    setCalls: [],
    removeCalls: [],
    refCalls: [],
    failNextSet: null,
    failNextRemove: null,
    nextFeaturesReadError: null,
    nextConnectedReadError: null,
  };

  const currentValue = (path: string): unknown => {
    if (path === '.info/connected') return state.connected;
    if (path === 'features') {
      return Object.keys(state.data).length === 0 ? null : { ...state.data };
    }
    if (path.startsWith('features/')) {
      const id = path.slice('features/'.length);
      return Object.prototype.hasOwnProperty.call(state.data, id)
        ? state.data[id]
        : null;
    }
    throw new Error(`Fake RTDB: unexpected path "${path}"`);
  };

  const emit = (path: string): void => {
    const value = currentValue(path);
    for (const registration of [...state.registrations]) {
      if (registration.active && registration.path === path) {
        registration.next({ val: () => value });
      }
    }
  };

  const getDatabase = vi.fn();
  const connectDatabaseEmulator = vi.fn();

  return {
    state,
    sdk: { getDatabase, connectDatabaseEmulator },
    currentValue,
    emit,
    reset(): void {
      state.data = {};
      state.connected = false;
      state.registrations = [];
      state.setCalls = [];
      state.removeCalls = [];
      state.refCalls = [];
      state.failNextSet = null;
      state.failNextRemove = null;
      state.nextFeaturesReadError = null;
      state.nextConnectedReadError = null;
      getDatabase.mockClear();
      connectDatabaseEmulator.mockClear();
    },
    activeListenerCount(path?: string): number {
      return state.registrations.filter(
        (registration) =>
          registration.active && (path === undefined || registration.path === path),
      ).length;
    },
    setConnected(connected: boolean): void {
      state.connected = connected;
      emit('.info/connected');
    },
    setRemoteFeature(id: string, record: unknown): void {
      state.data[id] = record;
      emit('features');
    },
    removeRemoteFeature(id: string): void {
      delete state.data[id];
      emit('features');
    },
  };
});

vi.mock('firebase/database', () => ({
  ref: (_database: unknown, path: string) => {
    fake.state.refCalls.push(path);
    return { path };
  },
  onValue: (
    target: { path: string },
    next: (snapshot: { val: () => unknown }) => void,
    onError?: (error: Error) => void,
  ) => {
    const registration = { path: target.path, next, onError, active: true };
    fake.state.registrations.push(registration);

    queueMicrotask(() => {
      if (!registration.active) return;

      let error: Error | null = null;
      if (target.path === 'features') {
        error = fake.state.nextFeaturesReadError;
        fake.state.nextFeaturesReadError = null;
      } else if (target.path === '.info/connected') {
        error = fake.state.nextConnectedReadError;
        fake.state.nextConnectedReadError = null;
      }

      if (error) {
        // Like the SDK after a permission denial: the listener is cancelled.
        registration.active = false;
        onError?.(error);
        return;
      }
      next({ val: () => fake.currentValue(target.path) });
    });

    return () => {
      registration.active = false;
    };
  },
  set: async (target: { path: string }, value: unknown) => {
    fake.state.setCalls.push({ path: target.path, value: structuredClone(value) });
    if (fake.state.failNextSet) {
      const error = fake.state.failNextSet;
      fake.state.failNextSet = null;
      throw error;
    }
    if (!target.path.startsWith('features/')) {
      throw new Error(`Fake RTDB: unexpected set path "${target.path}"`);
    }
    const id = target.path.slice('features/'.length);
    fake.state.data[id] = structuredClone(value);
    fake.emit('features');
  },
  remove: async (target: { path: string }) => {
    fake.state.removeCalls.push(target.path);
    if (fake.state.failNextRemove) {
      const error = fake.state.failNextRemove;
      fake.state.failNextRemove = null;
      throw error;
    }
    if (!target.path.startsWith('features/')) {
      throw new Error(`Fake RTDB: unexpected remove path "${target.path}"`);
    }
    const id = target.path.slice('features/'.length);
    delete fake.state.data[id];
    fake.emit('features');
  },
  getDatabase: fake.sdk.getDatabase,
  connectDatabaseEmulator: fake.sdk.connectDatabaseEmulator,
}));

import {
  CONNECTED_INFO_PATH,
  FEATURES_ROOT,
  FirebaseFeatureRepository,
} from '../firebaseRepository';

const CREATED = 1_700_000_000_000;
const UPDATED = 1_700_000_100_000;
const A = { latitude: -7.7713, longitude: 110.3778 };
const B = { latitude: -7.78, longitude: 110.38 };
const C = { latitude: -7.79, longitude: 110.39 };

const DATABASE = { __fake: true } as unknown as Database;

const FIREBASE_ENV_NAMES = [
  'EXPO_PUBLIC_FIREBASE_API_KEY',
  'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'EXPO_PUBLIC_FIREBASE_DATABASE_URL',
  'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET',
  'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'EXPO_PUBLIC_FIREBASE_APP_ID',
  'EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST',
] as const;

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

/** Raw record as stored in RTDB (no embedded id: the key supplies it). */
function remotePoint(name: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    type: 'point',
    name,
    color: 'amber',
    createdAt: CREATED,
    updatedAt: UPDATED,
    coordinate: A,
    ...overrides,
  };
}

function collect(repo: FirebaseFeatureRepository): {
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

/** Lets queued microtasks and zero-delay timers settle. */
async function flush(): Promise<void> {
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  fake.reset();
  for (const name of FIREBASE_ENV_NAMES) vi.stubEnv(name, '');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('FirebaseFeatureRepository — subscribe', () => {
  it('loads features from `features` and connection state from `.info/connected`', async () => {
    fake.state.connected = true;
    fake.state.data = {
      ftr_b: {
        type: 'polyline',
        name: '  Jalur  ',
        color: 'forest',
        createdAt: CREATED,
        updatedAt: UPDATED + 10,
        coordinates: [A, B],
      },
      ftr_a: remotePoint('Titik A', { color: 'clay' }),
      ftr_bad: { type: 'polygon', coordinates: [A, B] },
    };

    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    expect(repo.mode).toBe('firebase');
    const { snapshots, errors, unsubscribe } = collect(repo);
    await flush();

    const last = snapshots.at(-1);
    expect(last?.connected).toBe(true);
    expect(last?.features.map((feature) => feature.id)).toEqual(['ftr_b', 'ftr_a']);
    expect(last?.features[0]).toMatchObject({
      id: 'ftr_b',
      type: 'polyline',
      name: 'Jalur',
      coordinates: [A, B],
    });
    expect(errors).toEqual([]);
    expect(fake.state.refCalls).toEqual(
      expect.arrayContaining([FEATURES_ROOT, CONNECTED_INFO_PATH]),
    );
    expect(FEATURES_ROOT).toBe('features');
    expect(CONNECTED_INFO_PATH).toBe('.info/connected');
    unsubscribe();
  });

  it('emits connected: false while RTDB reports disconnected', async () => {
    fake.state.connected = false;
    fake.state.data = { ftr_a: remotePoint('Titik A') };

    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, unsubscribe } = collect(repo);
    await flush();

    expect(snapshots.at(-1)?.connected).toBe(false);
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_a']);
    unsubscribe();
  });

  it('streams remote creates, updates, deletes and connection changes in realtime', async () => {
    fake.state.connected = true;
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, errors, unsubscribe } = collect(repo);
    await flush();
    expect(snapshots.at(-1)).toEqual({ features: [], connected: true });

    // Another client creates a feature.
    fake.setRemoteFeature('ftr_remote', remotePoint('Remote'));
    await flush();
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_remote']);

    // Another client updates it.
    fake.setRemoteFeature(
      'ftr_remote',
      remotePoint('Remote v2', { updatedAt: UPDATED + 50 }),
    );
    await flush();
    expect(snapshots.at(-1)?.features[0].name).toBe('Remote v2');

    // A newer feature arrives and sorts first.
    fake.setRemoteFeature(
      'ftr_later',
      remotePoint('Later', { updatedAt: UPDATED + 100, coordinate: B }),
    );
    await flush();
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual([
      'ftr_later',
      'ftr_remote',
    ]);

    // Another client deletes one.
    fake.removeRemoteFeature('ftr_later');
    await flush();
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_remote']);

    // Connection state flows through without dropping the feature list.
    fake.setConnected(false);
    expect(snapshots.at(-1)?.connected).toBe(false);
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_remote']);

    fake.setConnected(true);
    expect(snapshots.at(-1)?.connected).toBe(true);
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_remote']);
    expect(errors).toEqual([]);
    unsubscribe();
  });

  it('normalizes RTDB records: key wins as id, invalid entries are skipped', async () => {
    fake.state.data = {
      ftr_key: {
        id: 'ftr_ignored',
        type: 'point',
        name: '  Dari RTDB  ',
        color: 'neon',
        createdAt: CREATED,
        updatedAt: UPDATED,
        coordinate: A,
      },
      ftr_junk: { type: 'point', coordinate: { latitude: NaN, longitude: 0 } },
      ftr_wrong: 'not-a-record',
    };

    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, errors, unsubscribe } = collect(repo);
    await flush();

    expect(snapshots.at(-1)?.features).toEqual([
      {
        id: 'ftr_key',
        type: 'point',
        name: 'Dari RTDB',
        color: 'clay',
        createdAt: CREATED,
        updatedAt: UPDATED,
        coordinate: A,
      },
    ]);
    expect(errors).toEqual([]);
    unsubscribe();
  });

  it('cleans up both listeners on unsubscribe and ignores later updates', async () => {
    fake.state.connected = true;
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, errors, unsubscribe } = collect(repo);
    await flush();

    expect(fake.activeListenerCount()).toBe(2);
    expect(fake.activeListenerCount('features')).toBe(1);
    expect(fake.activeListenerCount('.info/connected')).toBe(1);

    const count = snapshots.length;
    unsubscribe();

    expect(fake.activeListenerCount()).toBe(0);
    fake.setRemoteFeature('ftr_after_unsub', remotePoint('After'));
    fake.setConnected(false);
    await flush();

    expect(snapshots).toHaveLength(count);
    expect(errors).toEqual([]);
    expect(() => unsubscribe()).not.toThrow();
  });

  it('does not emit after unsubscribing before the initial snapshot arrives', async () => {
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, unsubscribe } = collect(repo);
    unsubscribe();
    await flush();

    expect(snapshots).toEqual([]);
    expect(fake.activeListenerCount()).toBe(0);
  });

  it('reports feature read failures via onError and keeps the connection listener alive', async () => {
    fake.state.nextFeaturesReadError = new Error('PERMISSION_DENIED: Permission denied');
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, errors, unsubscribe } = collect(repo);
    await flush();

    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(Error);
    expect(errors[0].message).toContain(
      'Gagal membaca data fitur dari Firebase Realtime Database',
    );
    expect(errors[0].message).toContain('PERMISSION_DENIED');
    expect(snapshots.at(-1)).toEqual({ features: [], connected: false });
    unsubscribe();
  });

  it('reports .info/connected read failures via onError', async () => {
    fake.state.nextConnectedReadError = new Error('connection info denied');
    fake.state.data = { ftr_a: remotePoint('Titik A') };
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, errors, unsubscribe } = collect(repo);
    await flush();

    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain(
      'Gagal memantau status koneksi Firebase Realtime Database',
    );
    expect(errors[0].message).toContain('connection info denied');
    // The features listener still delivered data.
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_a']);
    unsubscribe();
  });

  it('isolates exceptions thrown by onData listeners', async () => {
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const seen: RepositorySnapshot[] = [];
    const errors: Error[] = [];

    const throwingUnsubscribe = repo.subscribe(
      () => {
        throw new Error('UI boom');
      },
      () => undefined,
    );
    const unsubscribe = repo.subscribe(
      (snapshot) => seen.push(snapshot),
      (error) => errors.push(error),
    );
    await flush();

    fake.setRemoteFeature('ftr_x', remotePoint('X'));
    await flush();

    expect(seen.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_x']);
    expect(errors).toEqual([]);
    throwingUnsubscribe();
    unsubscribe();
  });
});

describe('FirebaseFeatureRepository — upsert', () => {
  it('writes the normalized feature at features/{id} and echoes it through the listener', async () => {
    fake.state.connected = true;
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, errors, unsubscribe } = collect(repo);
    await flush();

    const dirty = {
      ...makePoint('ftr_ui_1'),
      name: '  Kantor  ',
      color: 'neon',
    } as unknown as MapFeature;
    await repo.upsert(dirty);

    const expected = { ...makePoint('ftr_ui_1'), name: 'Kantor', color: 'clay' };
    expect(fake.state.setCalls).toEqual([
      { path: 'features/ftr_ui_1', value: expected },
    ]);
    await flush();
    expect(snapshots.at(-1)?.features).toEqual([expected]);
    expect(errors).toEqual([]);
    unsubscribe();
  });

  it('replaces an existing feature with the same id', async () => {
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    await repo.upsert(makePoint('ftr_a', { name: 'Lama' }));
    await repo.upsert(makePoint('ftr_a', { name: 'Baru' }));

    expect(fake.state.setCalls.map((call) => call.path)).toEqual([
      'features/ftr_a',
      'features/ftr_a',
    ]);
    expect(fake.state.data.ftr_a).toEqual(makePoint('ftr_a', { name: 'Baru' }));
  });

  it('rejects invalid features before writing anything', async () => {
    const repo = new FirebaseFeatureRepository({ database: DATABASE });

    await expect(
      repo.upsert(makePoint('bad/id') as unknown as MapFeature),
    ).rejects.toThrow(/Fitur tidak valid/);
    await expect(
      repo.upsert({
        ...makePoint('ftr_bad'),
        coordinate: { latitude: 999, longitude: 0 },
      } as unknown as MapFeature),
    ).rejects.toThrow(/Fitur tidak valid/);
    await expect(
      repo.upsert({ ...makePoint('ftr_bad'), type: 'polygon', coordinates: [A, B] } as unknown as MapFeature),
    ).rejects.toThrow(/Fitur tidak valid/);

    expect(fake.state.setCalls).toEqual([]);
  });

  it('surfaces write failures clearly and stays usable afterwards', async () => {
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    fake.state.failNextSet = new Error('PERMISSION_DENIED: Client does not have permission');

    await expect(repo.upsert(makePoint('ftr_denied'))).rejects.toThrow(
      /Gagal menyimpan fitur ke Firebase Realtime Database: PERMISSION_DENIED/,
    );
    expect(fake.state.setCalls).toHaveLength(1);
    expect(fake.state.data).toEqual({});

    await repo.upsert(makePoint('ftr_denied'));
    expect(fake.state.data.ftr_denied).toEqual(makePoint('ftr_denied'));
  });
});

describe('FirebaseFeatureRepository — remove', () => {
  it('deletes features/{id}, updates subscribers and resolves for missing ids', async () => {
    fake.state.connected = true;
    fake.state.data = {
      ftr_keep: remotePoint('Keep'),
      ftr_drop: remotePoint('Drop'),
    };
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    const { snapshots, unsubscribe } = collect(repo);
    await flush();

    await repo.remove('ftr_drop');
    await flush();

    expect(fake.state.removeCalls).toEqual(['features/ftr_drop']);
    expect(fake.state.data).not.toHaveProperty('ftr_drop');
    expect(snapshots.at(-1)?.features.map((feature) => feature.id)).toEqual(['ftr_keep']);

    // RTDB remove on a missing path is a no-op and resolves.
    await expect(repo.remove('ftr_missing')).resolves.toBeUndefined();
    expect(fake.state.removeCalls).toEqual([
      'features/ftr_drop',
      'features/ftr_missing',
    ]);
    unsubscribe();
  });

  it('rejects unsafe ids without calling the SDK', async () => {
    const repo = new FirebaseFeatureRepository({ database: DATABASE });

    for (const id of ['', '   ', 'bad/id', '../x', 'bad.id', 'bad id', 'a'.repeat(129)]) {
      await expect(repo.remove(id)).rejects.toThrow(/Id fitur tidak valid/);
    }
    expect(fake.state.removeCalls).toEqual([]);
  });

  it('surfaces delete failures clearly and keeps the feature', async () => {
    fake.state.data = { ftr_keep: remotePoint('Keep') };
    const repo = new FirebaseFeatureRepository({ database: DATABASE });
    fake.state.failNextRemove = new Error('PERMISSION_DENIED: remove denied');

    await expect(repo.remove('ftr_keep')).rejects.toThrow(
      /Gagal menghapus fitur dari Firebase Realtime Database: PERMISSION_DENIED/,
    );
    expect(fake.state.data).toHaveProperty('ftr_keep');
  });
});

describe('FirebaseFeatureRepository — lazy database resolution', () => {
  it('never throws at construction and reports missing configuration via onError / rejections', async () => {
    const repo = new FirebaseFeatureRepository();
    const snapshots: RepositorySnapshot[] = [];
    const errors: Error[] = [];

    expect(() => {
      const unsubscribe = repo.subscribe(
        (snapshot) => snapshots.push(snapshot),
        (error) => errors.push(error),
      );
      unsubscribe();
    }).not.toThrow();

    expect(errors).toHaveLength(1);
    expect(errors[0].message).toMatch(
      /Gagal menghubungkan ke Firebase Realtime Database: Firebase belum dikonfigurasi/,
    );
    expect(snapshots).toEqual([]);

    await expect(repo.upsert(makePoint('ftr_x'))).rejects.toThrow(
      /Gagal menyimpan fitur ke Firebase Realtime Database: Firebase belum dikonfigurasi/,
    );
    await expect(repo.remove('ftr_x')).rejects.toThrow(
      /Gagal menghapus fitur dari Firebase Realtime Database: Firebase belum dikonfigurasi/,
    );
    expect(fake.state.setCalls).toEqual([]);
    expect(fake.state.removeCalls).toEqual([]);
  });
});
