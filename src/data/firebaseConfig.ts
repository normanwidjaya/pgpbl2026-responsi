/**
 * Firebase bootstrap for PetaKerja.
 *
 * Design rules:
 *  - Firebase is OPTIONAL. With no EXPO_PUBLIC_FIREBASE_* value the app stays
 *    in local-draft mode: this module never initializes the SDK and never
 *    throws for blank/missing environment variables.
 *  - Env vars are read through static `process.env.EXPO_PUBLIC_*` dot-access
 *    so Expo's Babel transform can inline them into the web bundle. That is
 *    why `readExpoPublicFirebaseEnv()` lists every variable explicitly —
 *    do not replace it with a dynamic lookup.
 *  - Only the Realtime Database URL is required to enable Firebase. The other
 *    web-app fields are optional and forwarded to `initializeApp` when filled.
 *  - An emulator host is optional. When present it also enables Firebase mode;
 *    if no database URL was given, the demo URL
 *    `http://127.0.0.1:9000?ns=demo-petakerja` is used (see docs/FIREBASE.md).
 *
 * Pure helpers (`readFirebaseEnv`, `readFirebaseConfig`,
 * `parseDatabaseEmulatorHost`, `isFirebaseConfigured`) accept an injectable env
 * source and are safe to call in tests. The singleton getters
 * (`getFirebaseApp`, `getFirebaseDatabase`) are only called in Firebase mode.
 */
import {
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from 'firebase/app';
import {
  connectDatabaseEmulator,
  getDatabase,
  type Database,
} from 'firebase/database';

import { describeError } from './errors';

/** App name used for the shared Firebase singleton (also survives Fast Refresh). */
export const FIREBASE_APP_NAME = 'petakerja';

/** Database URL used when only the emulator host is configured. */
export const FIREBASE_EMULATOR_FALLBACK_DATABASE_URL =
  'http://127.0.0.1:9000?ns=demo-petakerja';

/** Default emulator port when `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST` has none. */
export const FIREBASE_EMULATOR_DEFAULT_PORT = 9000;

const NOT_CONFIGURED_MESSAGE =
  'Firebase belum dikonfigurasi. Isi EXPO_PUBLIC_FIREBASE_DATABASE_URL (atau EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST) di .env lalu jalankan ulang Expo. Biarkan kosong untuk memakai draf lokal.';

/** Partial env object accepted by the pure helpers; injected in tests. */
export type FirebaseEnvSource = Readonly<Partial<ExpoPublicFirebaseEnv>>;

/** Raw Expo public env variables, exactly as named in `.env`. */
export interface ExpoPublicFirebaseEnv {
  EXPO_PUBLIC_FIREBASE_API_KEY?: string;
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?: string;
  EXPO_PUBLIC_FIREBASE_DATABASE_URL?: string;
  EXPO_PUBLIC_FIREBASE_PROJECT_ID?: string;
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?: string;
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?: string;
  EXPO_PUBLIC_FIREBASE_APP_ID?: string;
  EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST?: string;
}

/** Trimmed, optional-value Firebase env. Empty strings mean "not provided". */
export interface FirebaseEnv {
  databaseURL: string;
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  databaseEmulatorHost: string;
}

export interface FirebaseEmulatorTarget {
  host: string;
  port: number;
}

/** Result of turning env vars into Firebase initialization inputs. */
export interface FirebaseRuntimeConfig {
  /** True when Firebase mode should be used instead of local drafts. */
  configured: boolean;
  /** Options for `initializeApp`, or null when Firebase is not configured. */
  options: FirebaseOptions | null;
  /** Effective RTDB URL (may be the emulator fallback), or null when disabled. */
  databaseURL: string | null;
  /** `projectId` from env, or null. Never contains credentials. */
  projectId: string | null;
  /** Emulator target when `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST` is valid. */
  emulator: FirebaseEmulatorTarget | null;
}

function clean(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Reads the Expo public Firebase variables.
 *
 * Keep every access as a literal `process.env.EXPO_PUBLIC_*` member expression
 * so Expo/Metro can statically inline the values at bundle time. Reading env
 * through the default parameter of `readFirebaseEnv` works in Node/Vitest, but
 * only this function is visible to Expo's inliner.
 */
export function readExpoPublicFirebaseEnv(): ExpoPublicFirebaseEnv {
  return {
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_DATABASE_URL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID:
      process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST:
      process.env.EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST,
  };
}

/**
 * Pure env reader: trims values and omits blank optional fields.
 * Defaults to the statically-read Expo env; pass a plain object in tests.
 */
export function readFirebaseEnv(
  source: FirebaseEnvSource = readExpoPublicFirebaseEnv(),
): FirebaseEnv {
  const apiKey = clean(source.EXPO_PUBLIC_FIREBASE_API_KEY);
  const authDomain = clean(source.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN);
  const databaseURL = clean(source.EXPO_PUBLIC_FIREBASE_DATABASE_URL);
  const projectId = clean(source.EXPO_PUBLIC_FIREBASE_PROJECT_ID);
  const storageBucket = clean(source.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET);
  const messagingSenderId = clean(source.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID);
  const appId = clean(source.EXPO_PUBLIC_FIREBASE_APP_ID);
  const databaseEmulatorHost = clean(
    source.EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST,
  );

  return {
    databaseURL,
    ...(apiKey ? { apiKey } : {}),
    ...(authDomain ? { authDomain } : {}),
    ...(projectId ? { projectId } : {}),
    ...(storageBucket ? { storageBucket } : {}),
    ...(messagingSenderId ? { messagingSenderId } : {}),
    ...(appId ? { appId } : {}),
    databaseEmulatorHost,
  };
}

function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

/**
 * Parses `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST`.
 *
 * Accepted forms: `host`, `host:port`, `http://host:port`, `[::1]:9000`.
 * The port defaults to 9000 when omitted. Returns null for blank or invalid
 * input so a typo can never crash the app (Firebase then stays disabled
 * unless a database URL was provided).
 */
export function parseDatabaseEmulatorHost(raw: unknown): FirebaseEmulatorTarget | null {
  if (typeof raw !== 'string') return null;

  let value = raw.trim();
  if (!value) return null;

  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  value = value.replace(/\/+$/, '');
  if (!value) return null;

  // Bracketed IPv6, with an optional port: [::1] or [::1]:9000.
  const bracketed = /^\[([^\]]+)\](?::(\d{1,5}))?$/.exec(value);
  if (bracketed) {
    const host = bracketed[1];
    const port = bracketed[2] ? Number(bracketed[2]) : FIREBASE_EMULATOR_DEFAULT_PORT;
    if (!host || !isValidPort(port)) return null;
    return { host, port };
  }

  const colonCount = (value.match(/:/g) ?? []).length;

  if (colonCount === 0) {
    if (!/^[A-Za-z0-9._-]+$/.test(value)) return null;
    return { host: value, port: FIREBASE_EMULATOR_DEFAULT_PORT };
  }

  if (colonCount === 1) {
    const [host, portText] = value.split(':');
    if (!host || !/^[A-Za-z0-9._-]+$/.test(host)) return null;
    const port = portText === '' ? FIREBASE_EMULATOR_DEFAULT_PORT : Number(portText);
    if (!/^\d{1,5}$/.test(portText) && portText !== '') return null;
    if (!isValidPort(port)) return null;
    return { host, port };
  }

  // More than one colon: treat as a bare IPv6 literal without a port.
  if (!/^[0-9A-Fa-f:.]+$/.test(value)) return null;
  return { host: value, port: FIREBASE_EMULATOR_DEFAULT_PORT };
}

/**
 * Pure config builder. Firebase mode is enabled when a database URL OR a valid
 * emulator host is present. Never throws and never touches the SDK.
 */
export function readFirebaseConfig(
  source: FirebaseEnvSource = readExpoPublicFirebaseEnv(),
): FirebaseRuntimeConfig {
  const env = readFirebaseEnv(source);
  const emulator = parseDatabaseEmulatorHost(env.databaseEmulatorHost);
  const databaseURL =
    env.databaseURL ||
    (emulator ? FIREBASE_EMULATOR_FALLBACK_DATABASE_URL : '');

  if (!databaseURL) {
    return {
      configured: false,
      options: null,
      databaseURL: null,
      projectId: env.projectId ?? null,
      emulator: null,
    };
  }

  const options: FirebaseOptions = { databaseURL };
  if (env.apiKey) options.apiKey = env.apiKey;
  if (env.authDomain) options.authDomain = env.authDomain;
  if (env.projectId) options.projectId = env.projectId;
  if (env.storageBucket) options.storageBucket = env.storageBucket;
  if (env.messagingSenderId) options.messagingSenderId = env.messagingSenderId;
  if (env.appId) options.appId = env.appId;

  return {
    configured: true,
    options,
    databaseURL,
    projectId: env.projectId ?? null,
    emulator,
  };
}

/** True when the app should use Firebase Realtime Database instead of drafts. */
export function isFirebaseConfigured(
  source: FirebaseEnvSource = readExpoPublicFirebaseEnv(),
): boolean {
  return readFirebaseConfig(source).configured;
}

// ---------------------------------------------------------------------------
// Singleton SDK handles. Only touched in Firebase mode.
// ---------------------------------------------------------------------------

let firebaseAppSingleton: FirebaseApp | null = null;
let firebaseDatabaseSingleton: Database | null = null;

/**
 * Returns the shared Firebase app, initializing it on first use.
 * Throws a helpful error when called without configuration — callers must
 * check `isFirebaseConfigured()` (the repositories do this lazily).
 */
export function getFirebaseApp(): FirebaseApp {
  if (firebaseAppSingleton) return firebaseAppSingleton;

  const config = readFirebaseConfig();
  if (!config.configured || !config.options) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }

  // Reuse an app created before a Fast Refresh / module reload.
  const existing = getApps().find((candidate) => candidate.name === FIREBASE_APP_NAME);
  firebaseAppSingleton =
    existing ?? initializeApp(config.options, FIREBASE_APP_NAME);
  return firebaseAppSingleton;
}

/**
 * Returns the shared Realtime Database handle, connecting it to the emulator
 * when `EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST` is set. Initialization is
 * lazy: nothing is initialized or thrown at module import time.
 */
export function getFirebaseDatabase(): Database {
  if (firebaseDatabaseSingleton) return firebaseDatabaseSingleton;

  const config = readFirebaseConfig();
  if (!config.configured || !config.databaseURL) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }

  try {
    const app = getFirebaseApp();
    const database = getDatabase(app, config.databaseURL);
    if (config.emulator) {
      // Idempotent in firebase v13 when called again with the same host/port,
      // which keeps Expo Fast Refresh safe.
      connectDatabaseEmulator(database, config.emulator.host, config.emulator.port);
    }
    firebaseDatabaseSingleton = database;
    return database;
  } catch (error) {
    throw new Error(
      `Gagal menginisialisasi Firebase Realtime Database: ${describeError(error)} Periksa EXPO_PUBLIC_FIREBASE_DATABASE_URL.`,
    );
  }
}

/**
 * Clears cached SDK handles (tests only). Existing Firebase apps stay alive in
 * `getApps()` and are reused by `getFirebaseApp()` on the next call.
 */
export function resetFirebaseSingletonsForTests(): void {
  firebaseAppSingleton = null;
  firebaseDatabaseSingleton = null;
}
