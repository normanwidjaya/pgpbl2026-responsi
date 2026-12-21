/**
 * Public data-layer API for the UI.
 *
 * Usage:
 *   const repository = getRepository(); // local drafts, or Firebase when configured
 *   useEffect(() => repository.subscribe(
 *     ({ features, connected }) => { ... },
 *     (error) => { ... },
 *   ), [repository]);
 *   await repository.upsert(feature); // rejects with a readable Error
 *   await repository.remove(id);
 *
 * Mode selection happens once per app run, purely from env:
 *   - no EXPO_PUBLIC_FIREBASE_DATABASE_URL / emulator host -> local drafts
 *     (AsyncStorage; localStorage on web)
 *   - database URL or emulator host present -> Firebase Realtime Database
 *
 * `getStorageInfo()` is safe to show in the UI: it exposes only the mode,
 * configuration flag, project id and emulator flag — never API keys or URLs
 * containing credentials.
 */
import { isFirebaseConfigured, readFirebaseConfig } from './firebaseConfig';
import { FirebaseFeatureRepository } from './firebaseRepository';
import { LocalFeatureRepository } from './localRepository';
import type { FeatureRepository, StorageMode } from './contracts';

/** Non-sensitive storage summary for UI badges / settings screens. */
export interface StorageInfo {
  mode: StorageMode;
  isFirebaseConfigured: boolean;
  /** Firebase project id when provided via EXPO_PUBLIC_FIREBASE_PROJECT_ID. */
  projectId?: string;
  /** True when the Realtime Database emulator host is configured. */
  emulator: boolean;
  /** True when data is stored only on this device (local-draft mode). */
  isLocalDraft: boolean;
}

/**
 * Creates a repository for the current environment. Never throws and never
 * initializes Firebase by itself: the Firebase repository resolves its database
 * lazily, so misconfiguration surfaces through `onError` / rejected writes.
 */
export function createFeatureRepository(): FeatureRepository {
  return isFirebaseConfigured()
    ? new FirebaseFeatureRepository()
    : new LocalFeatureRepository();
}

let repositorySingleton: FeatureRepository | null = null;

/**
 * Returns the process-wide repository used by the app. Call this from a
 * `useMemo`/module scope and subscribe once; the same instance is returned on
 * every call.
 */
export function getRepository(): FeatureRepository {
  if (!repositorySingleton) {
    repositorySingleton = createFeatureRepository();
  }
  return repositorySingleton;
}

/** Describes where features are stored without exposing credentials. */
export function getStorageInfo(): StorageInfo {
  const config = readFirebaseConfig();
  const mode: StorageMode = config.configured ? 'firebase' : 'local';
  return {
    mode,
    isFirebaseConfigured: config.configured,
    ...(config.projectId ? { projectId: config.projectId } : {}),
    emulator: config.emulator !== null,
    isLocalDraft: mode === 'local',
  };
}

/** Clears the cached repository (tests / hot-reload tooling only). */
export function resetRepositoryForTests(): void {
  repositorySingleton = null;
}

// ---------------------------------------------------------------------------
// Re-exports so UI code can import everything data-related from one place.
// ---------------------------------------------------------------------------

export { STORAGE_KEYS } from './contracts';
export type {
  FeatureRepository,
  RepositorySnapshot,
  StorageMode,
} from './contracts';

export { LocalFeatureRepository, parseStoredFeatures } from './localRepository';
export type {
  KeyValueStorage,
  LocalFeatureRepositoryOptions,
} from './localRepository';

export {
  CONNECTED_INFO_PATH,
  FEATURES_ROOT,
  FirebaseFeatureRepository,
} from './firebaseRepository';
export type { FirebaseFeatureRepositoryOptions } from './firebaseRepository';

export {
  MAX_FEATURE_ID_LENGTH,
  MAX_FEATURE_NAME_LENGTH,
  cleanFeatureName,
  isSafeFeatureId,
  normalizeFeature,
  normalizeFeatureDescription,
  normalizeFeatures,
  sortFeatures,
} from './normalizeFeature';
export type {
  NormalizeFeatureContext,
  NormalizeFeaturesContext,
} from './normalizeFeature';

export {
  FIREBASE_APP_NAME,
  FIREBASE_EMULATOR_DEFAULT_PORT,
  FIREBASE_EMULATOR_FALLBACK_DATABASE_URL,
  getFirebaseApp,
  getFirebaseDatabase,
  isFirebaseConfigured,
  parseDatabaseEmulatorHost,
  readExpoPublicFirebaseEnv,
  readFirebaseConfig,
  readFirebaseEnv,
  resetFirebaseSingletonsForTests,
} from './firebaseConfig';
export type {
  ExpoPublicFirebaseEnv,
  FirebaseEmulatorTarget,
  FirebaseEnv,
  FirebaseEnvSource,
  FirebaseRuntimeConfig,
} from './firebaseConfig';

export { describeError, toError } from './errors';

export type {
  Coordinate,
  FeatureColor,
  FeatureType,
  MapFeature,
  PointFeature,
  PolygonFeature,
  PolylineFeature,
} from '../domain/feature';
