import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** AsyncStorage mock so the local-mode public API can be exercised end to end. */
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

import type { PointFeature } from '../../domain/feature';
import type { RepositorySnapshot } from '../contracts';
import { resetFirebaseSingletonsForTests } from '../firebaseConfig';
import { FirebaseFeatureRepository } from '../firebaseRepository';
import {
  createFeatureRepository,
  getRepository,
  getStorageInfo,
  resetRepositoryForTests,
} from '../index';
import { LocalFeatureRepository } from '../localRepository';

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

const DATABASE_URL =
  'https://demo-petakerja-default-rtdb.asia-southeast1.firebasedatabase.app';
const API_KEY = 'super-secret-api-key-value';

const feature: PointFeature = {
  id: 'ftr_index_1',
  type: 'point',
  name: 'Kantor Kelurahan',
  color: 'clay',
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_100_000,
  coordinate: { latitude: -7.7713, longitude: 110.3778 },
};

beforeEach(() => {
  for (const name of FIREBASE_ENV_NAMES) vi.stubEnv(name, '');
  memory.store.clear();
  memory.getItem.mockClear();
  memory.setItem.mockClear();
  resetRepositoryForTests();
  resetFirebaseSingletonsForTests();
});

afterEach(() => {
  resetRepositoryForTests();
  resetFirebaseSingletonsForTests();
  vi.unstubAllEnvs();
});

describe('getStorageInfo / mode selection with blank env', () => {
  it('uses local drafts when nothing is configured', () => {
    expect(getStorageInfo()).toEqual({
      mode: 'local',
      isFirebaseConfigured: false,
      emulator: false,
      isLocalDraft: true,
    });
    expect(getStorageInfo()).not.toHaveProperty('projectId');

    const repository = createFeatureRepository();
    expect(repository).toBeInstanceOf(LocalFeatureRepository);
    expect(repository.mode).toBe('local');
  });

  it('falls back to local mode for an invalid emulator host', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST', 'localhost:oops');

    expect(getStorageInfo()).toMatchObject({
      mode: 'local',
      isFirebaseConfigured: false,
      emulator: false,
      isLocalDraft: true,
    });
    expect(createFeatureRepository()).toBeInstanceOf(LocalFeatureRepository);
  });
});

describe('getStorageInfo / mode selection with Firebase env', () => {
  it('uses Firebase when only the database URL is filled in', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', DATABASE_URL);

    expect(getStorageInfo()).toEqual({
      mode: 'firebase',
      isFirebaseConfigured: true,
      emulator: false,
      isLocalDraft: false,
    });
    const repository = createFeatureRepository();
    expect(repository).toBeInstanceOf(FirebaseFeatureRepository);
    expect(repository.mode).toBe('firebase');
  });

  it('enables Firebase (and the emulator flag) from the emulator host alone', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST', '127.0.0.1:9000');

    expect(getStorageInfo()).toEqual({
      mode: 'firebase',
      isFirebaseConfigured: true,
      emulator: true,
      isLocalDraft: false,
    });
    expect(createFeatureRepository()).toBeInstanceOf(FirebaseFeatureRepository);
  });

  it('reports projectId without leaking apiKey or the database URL', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', DATABASE_URL);
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID', 'demo-petakerja');
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_API_KEY', API_KEY);

    const info = getStorageInfo();

    expect(info).toEqual({
      mode: 'firebase',
      isFirebaseConfigured: true,
      projectId: 'demo-petakerja',
      emulator: false,
      isLocalDraft: false,
    });
    const serialized = JSON.stringify(info);
    expect(serialized).not.toContain(API_KEY);
    expect(serialized).not.toContain(DATABASE_URL);
    expect(serialized).not.toContain('firebaseio');
    expect(serialized).not.toContain('firebasedatabase');
  });

  it('never initializes the Firebase SDK just by selecting the repository', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', 'not-a-url');
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_API_KEY', API_KEY);

    // Construction is lazy: an invalid URL only fails when the repo is used.
    expect(() => getRepository()).not.toThrow();
    expect(getRepository()).toBeInstanceOf(FirebaseFeatureRepository);
  });
});

describe('getRepository singleton', () => {
  it('returns the same instance until reset, while createFeatureRepository makes new ones', () => {
    const first = getRepository();
    const second = getRepository();
    expect(first).toBe(second);
    expect(createFeatureRepository()).not.toBe(first);
    expect(createFeatureRepository()).not.toBe(createFeatureRepository());

    resetRepositoryForTests();
    expect(getRepository()).not.toBe(first);
    expect(getRepository().mode).toBe('local');
  });

  it('works end to end in local-draft mode through the public API', async () => {
    const repository = getRepository();
    expect(repository.mode).toBe('local');

    const snapshots: RepositorySnapshot[] = [];
    const errors: Error[] = [];
    const unsubscribe = repository.subscribe(
      (snapshot) => snapshots.push(snapshot),
      (error) => errors.push(error),
    );
    await (repository as LocalFeatureRepository).whenReady();

    expect(snapshots.at(-1)).toEqual({ features: [], connected: false });

    await repository.upsert(feature);
    expect(snapshots.at(-1)).toEqual({ features: [feature], connected: false });
    expect(memory.store.has('petakerja:features:v1')).toBe(true);

    await repository.remove(feature.id);
    expect(snapshots.at(-1)).toEqual({ features: [], connected: false });
    expect(errors).toEqual([]);

    unsubscribe();
  });
});
