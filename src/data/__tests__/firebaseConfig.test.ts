import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  FIREBASE_EMULATOR_FALLBACK_DATABASE_URL,
  getFirebaseApp,
  getFirebaseDatabase,
  isFirebaseConfigured,
  parseDatabaseEmulatorHost,
  readExpoPublicFirebaseEnv,
  readFirebaseConfig,
  readFirebaseEnv,
} from '../firebaseConfig';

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

const FULL_ENV = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'api-key-123',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-petakerja.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_DATABASE_URL: DATABASE_URL,
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-petakerja',
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'demo-petakerja.appspot.com',
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
  EXPO_PUBLIC_FIREBASE_APP_ID: '1:1234567890:web:abcdef',
} as const;

function blankProcessEnv(): void {
  for (const name of FIREBASE_ENV_NAMES) vi.stubEnv(name, '');
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('readFirebaseEnv', () => {
  it('treats a blank source as not configured and omits optional fields', () => {
    const env = readFirebaseEnv({});

    expect(env.databaseURL).toBe('');
    expect(env.databaseEmulatorHost).toBe('');
    expect(env).toEqual({ databaseURL: '', databaseEmulatorHost: '' });
    expect(isFirebaseConfigured({})).toBe(false);

    expect(readFirebaseConfig({})).toEqual({
      configured: false,
      options: null,
      databaseURL: null,
      projectId: null,
      emulator: null,
    });
    expect(readFirebaseConfig({}).options).toBeNull();
  });

  it('ignores whitespace-only values instead of trying to use them', () => {
    const source = Object.fromEntries(
      FIREBASE_ENV_NAMES.map((name) => [name, '   \t  ']),
    );

    expect(readFirebaseEnv(source)).toEqual({
      databaseURL: '',
      databaseEmulatorHost: '',
    });
    expect(isFirebaseConfigured(source)).toBe(false);
    expect(readFirebaseConfig(source).configured).toBe(false);
  });

  it('trims every value it reads', () => {
    const env = readFirebaseEnv({
      EXPO_PUBLIC_FIREBASE_DATABASE_URL: `  ${DATABASE_URL}  `,
      EXPO_PUBLIC_FIREBASE_API_KEY: '  key  ',
      EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST: ' 127.0.0.1:9000 ',
    });

    expect(env.databaseURL).toBe(DATABASE_URL);
    expect(env.apiKey).toBe('key');
    expect(env.databaseEmulatorHost).toBe('127.0.0.1:9000');
    expect(env).not.toHaveProperty('projectId');
  });
});

describe('readFirebaseConfig', () => {
  it('enables Firebase with only the database URL', () => {
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_DATABASE_URL: DATABASE_URL,
    });

    expect(config.configured).toBe(true);
    expect(config.databaseURL).toBe(DATABASE_URL);
    expect(config.options).toEqual({ databaseURL: DATABASE_URL });
    // Optional fields must not be passed as undefined/empty strings.
    expect(Object.keys(config.options ?? {})).toEqual(['databaseURL']);
    expect(config.projectId).toBeNull();
    expect(config.emulator).toBeNull();
    expect(isFirebaseConfigured({ EXPO_PUBLIC_FIREBASE_DATABASE_URL: DATABASE_URL })).toBe(
      true,
    );
  });

  it('forwards optional Firebase web config fields when present', () => {
    const config = readFirebaseConfig(FULL_ENV);

    expect(config.configured).toBe(true);
    expect(config.projectId).toBe('demo-petakerja');
    expect(config.options).toEqual({
      databaseURL: DATABASE_URL,
      apiKey: 'api-key-123',
      authDomain: 'demo-petakerja.firebaseapp.com',
      projectId: 'demo-petakerja',
      storageBucket: 'demo-petakerja.appspot.com',
      messagingSenderId: '1234567890',
      appId: '1:1234567890:web:abcdef',
    });
  });

  it('does not mutate the env source it is given', () => {
    const source = { ...FULL_ENV };
    const snapshot = { ...source };
    readFirebaseConfig(source);
    readFirebaseEnv(source);
    expect(source).toEqual(snapshot);
  });

  it('enables the emulator mode from the host alone using the fallback URL', () => {
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST: '127.0.0.1:9000',
    });

    expect(config.configured).toBe(true);
    expect(config.databaseURL).toBe(FIREBASE_EMULATOR_FALLBACK_DATABASE_URL);
    expect(config.options).toEqual({
      databaseURL: FIREBASE_EMULATOR_FALLBACK_DATABASE_URL,
    });
    expect(config.emulator).toEqual({ host: '127.0.0.1', port: 9000 });
  });

  it('prefers an explicit database URL when the emulator is enabled', () => {
    const explicit = 'https://demo-petakerja-default-rtdb.firebaseio.com';
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_DATABASE_URL: explicit,
      EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST: 'http://localhost:9001/',
    });

    expect(config.databaseURL).toBe(explicit);
    expect(config.options?.databaseURL).toBe(explicit);
    expect(config.emulator).toEqual({ host: 'localhost', port: 9001 });
  });

  it('keeps a real database URL working when the emulator host is malformed', () => {
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_DATABASE_URL: DATABASE_URL,
      EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST: 'localhost:not-a-port',
    });

    expect(config.configured).toBe(true);
    expect(config.databaseURL).toBe(DATABASE_URL);
    expect(config.emulator).toBeNull();
  });

  it('stays in local mode when only an invalid emulator host is provided', () => {
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST: 'localhost:not-a-port',
    });

    expect(config.configured).toBe(false);
    expect(config.options).toBeNull();
    expect(config.emulator).toBeNull();
    expect(isFirebaseConfigured({ EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST: ' ' })).toBe(
      false,
    );
  });

  it('reports the project id even while in local mode (not a secret)', () => {
    const config = readFirebaseConfig({
      EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo-petakerja',
    });

    expect(config.configured).toBe(false);
    expect(config.projectId).toBe('demo-petakerja');
  });
});

describe('parseDatabaseEmulatorHost', () => {
  it.each([
    ['127.0.0.1:9000', { host: '127.0.0.1', port: 9000 }],
    ['localhost', { host: 'localhost', port: 9000 }],
    ['localhost:9001', { host: 'localhost', port: 9001 }],
    ['http://127.0.0.1:9000/', { host: '127.0.0.1', port: 9000 }],
    ['https://localhost:9443', { host: 'localhost', port: 9443 }],
    ['127.0.0.1:', { host: '127.0.0.1', port: 9000 }],
    ['[::1]:9000', { host: '::1', port: 9000 }],
    ['[::1]', { host: '::1', port: 9000 }],
    ['::1', { host: '::1', port: 9000 }],
    [' 127.0.0.1:9000 ', { host: '127.0.0.1', port: 9000 }],
  ])('parses %j', (raw, expected) => {
    expect(parseDatabaseEmulatorHost(raw)).toEqual(expected);
  });

  it.each([
    '',
    '   ',
    'http://',
    '127.0.0.1:0',
    '127.0.0.1:70000',
    '127.0.0.1:abc',
    '127.0.0.1:-1',
    'localhost:9000/extra',
    'http://localhost:9000/path',
    'bad host',
    'host?query=1',
    undefined,
    null,
    9000,
  ])('rejects invalid input %j', (raw) => {
    expect(parseDatabaseEmulatorHost(raw)).toBeNull();
  });
});

describe('Expo env bridge', () => {
  it('reads process.env at call time via static EXPO_PUBLIC_* references', () => {
    blankProcessEnv();
    expect(isFirebaseConfigured()).toBe(false);

    vi.stubEnv('EXPO_PUBLIC_FIREBASE_DATABASE_URL', ` ${DATABASE_URL} `);
    vi.stubEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID', 'demo-petakerja');

    expect(readExpoPublicFirebaseEnv().EXPO_PUBLIC_FIREBASE_DATABASE_URL).toBe(
      ` ${DATABASE_URL} `,
    );
    expect(isFirebaseConfigured()).toBe(true);
    const config = readFirebaseConfig();
    expect(config.databaseURL).toBe(DATABASE_URL);
    expect(config.projectId).toBe('demo-petakerja');
  });

  it('does not enable Firebase when the real env is blank', () => {
    blankProcessEnv();
    expect(isFirebaseConfigured()).toBe(false);
    expect(readFirebaseConfig().options).toBeNull();
  });
});

describe('singleton getters without configuration', () => {
  it('never initializes Firebase and throws a helpful error instead', () => {
    blankProcessEnv();

    expect(() => getFirebaseApp()).toThrow(/Firebase belum dikonfigurasi/);
    expect(() => getFirebaseDatabase()).toThrow(/Firebase belum dikonfigurasi/);
  });
});
