/**
 * Runtime tests for the Firebase singleton getters. The SDK is mocked so these
 * tests verify initialization inputs, emulator wiring, caching and error
 * wrapping without ever opening a network connection.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => {
  interface FakeApp {
    name: string;
    options: Record<string, unknown>;
  }

  const apps: FakeApp[] = [];
  const fakeDb = { __fakeDatabase: true };

  const initializeApp = vi.fn(
    (options: Record<string, unknown>, name: string): FakeApp => {
      const app = { name, options };
      apps.push(app);
      return app;
    },
  );
  const getApps = vi.fn((): FakeApp[] => apps);
  const getDatabase = vi.fn(
    (_app: FakeApp, _url: string): typeof fakeDb => fakeDb,
  );
  const connectDatabaseEmulator = vi.fn(
    (_db: unknown, _host: string, _port: number): void => undefined,
  );

  return {
    apps,
    fakeDb,
    initializeApp,
    getApps,
    getDatabase,
    connectDatabaseEmulator,
  };
});

vi.mock('firebase/app', () => ({
  getApps: sdk.getApps,
  initializeApp: sdk.initializeApp,
}));

vi.mock('firebase/database', () => ({
  getDatabase: sdk.getDatabase,
  connectDatabaseEmulator: sdk.connectDatabaseEmulator,
  // Imported transitively by firebaseRepository; unused in this suite.
  onValue: vi.fn(),
  ref: vi.fn(),
  remove: vi.fn(),
  set: vi.fn(),
}));

import {
  FIREBASE_APP_NAME,
  FIREBASE_EMULATOR_FALLBACK_DATABASE_URL,
  getFirebaseApp,
  getFirebaseDatabase,
  resetFirebaseSingletonsForTests,
} from '../firebaseConfig';

const DATABASE_URL =
  'https://demo-petakerja-default-rtdb.asia-southeast1.firebasedatabase.app';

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

beforeEach(() => {
  for (const name of FIREBASE_ENV_NAMES) vi.stubEnv(name, '');
  sdk.apps.length = 0;
  sdk.initializeApp.mockClear();
  sdk.getApps.mockClear();
  sdk.getDatabase.mockClear();
  sdk.connectDatabaseEmulator.mockClear();
  resetFirebaseSingletonsForTests();
});

afterEach(() => {
  resetFirebaseSingletonsForTests();
  vi.unstubAllEnvs();
});

describe('getFirebaseApp', () => {
  it('initializes once with the configured options and reuses the app', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', DATABASE_URL);
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_API_KEY', 'key-123');
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID', 'demo-petakerja');

    const app = getFirebaseApp();

    expect(sdk.initializeApp).toHaveBeenCalledTimes(1);
    expect(sdk.initializeApp).toHaveBeenCalledWith(
      { databaseURL: DATABASE_URL, apiKey: 'key-123', projectId: 'demo-petakerja' },
      FIREBASE_APP_NAME,
    );
    expect(getFirebaseApp()).toBe(app);
    expect(sdk.initializeApp).toHaveBeenCalledTimes(1);
  });

  it('reuses an app left in Firebase getApps() by a previous module load (Fast Refresh)', () => {
    const preexisting = { name: FIREBASE_APP_NAME, options: { databaseURL: DATABASE_URL } };
    sdk.apps.push(preexisting);
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', DATABASE_URL);

    expect(getFirebaseApp()).toBe(preexisting);
    expect(sdk.initializeApp).not.toHaveBeenCalled();
  });
});

describe('getFirebaseDatabase', () => {
  it('creates the database lazily from the configured URL, once, without the emulator', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', DATABASE_URL);

    const database = getFirebaseDatabase();

    expect(database).toBe(sdk.fakeDb);
    expect(sdk.getDatabase).toHaveBeenCalledTimes(1);
    expect(sdk.getDatabase).toHaveBeenCalledWith(
      expect.objectContaining({ name: FIREBASE_APP_NAME }),
      DATABASE_URL,
    );
    expect(sdk.connectDatabaseEmulator).not.toHaveBeenCalled();
    expect(getFirebaseDatabase()).toBe(database);
    expect(sdk.getDatabase).toHaveBeenCalledTimes(1);
  });

  it('connects to the emulator using the fallback URL when only the emulator host is set', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST', '127.0.0.1:9000');

    const database = getFirebaseDatabase();

    expect(database).toBe(sdk.fakeDb);
    expect(sdk.getDatabase).toHaveBeenCalledWith(
      expect.anything(),
      FIREBASE_EMULATOR_FALLBACK_DATABASE_URL,
    );
    expect(sdk.connectDatabaseEmulator).toHaveBeenCalledTimes(1);
    expect(sdk.connectDatabaseEmulator).toHaveBeenCalledWith(sdk.fakeDb, '127.0.0.1', 9000);

    expect(getFirebaseDatabase()).toBe(database);
    expect(sdk.connectDatabaseEmulator).toHaveBeenCalledTimes(1);
  });

  it('honours an explicit database URL and custom emulator host/port', () => {
    const explicit = 'http://127.0.0.1:9000?ns=demo-petakerja-default-rtdb';
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', explicit);
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST', 'http://localhost:9005/');

    getFirebaseDatabase();

    expect(sdk.getDatabase).toHaveBeenCalledWith(expect.anything(), explicit);
    expect(sdk.connectDatabaseEmulator).toHaveBeenCalledWith(sdk.fakeDb, 'localhost', 9005);
  });

  it('wraps invalid database URL failures and retries on the next call', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', 'not-a-valid-url');
    sdk.getDatabase.mockImplementationOnce(() => {
      throw new Error('Cannot parse Firebase url');
    });

    expect(() => getFirebaseDatabase()).toThrow(
      /Gagal menginisialisasi Firebase Realtime Database: Cannot parse Firebase url/,
    );
    expect(sdk.getDatabase).toHaveBeenCalledTimes(1);

    // A failed initialization must not be cached: fix the env/retry and it works.
    sdk.getDatabase.mockImplementationOnce(() => sdk.fakeDb);
    expect(getFirebaseDatabase()).toBe(sdk.fakeDb);
    expect(sdk.getDatabase).toHaveBeenCalledTimes(2);
  });

  it('does not call the SDK when Firebase is not configured', () => {
    expect(() => getFirebaseDatabase()).toThrow(/Firebase belum dikonfigurasi/);
    expect(sdk.getDatabase).not.toHaveBeenCalled();
    expect(sdk.connectDatabaseEmulator).not.toHaveBeenCalled();
  });

  it('resetFirebaseSingletonsForTests clears handles but reuses the existing app', () => {
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', DATABASE_URL);

    const first = getFirebaseDatabase();
    resetFirebaseSingletonsForTests();
    const second = getFirebaseDatabase();

    expect(second).toBe(first);
    expect(sdk.initializeApp).toHaveBeenCalledTimes(1);
    expect(sdk.getDatabase).toHaveBeenCalledTimes(2);
  });
});
