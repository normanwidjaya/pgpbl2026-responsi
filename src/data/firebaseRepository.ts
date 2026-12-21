/**
 * Firebase Realtime Database repository.
 *
 * Layout: every feature is stored at `features/{id}` as a complete MapFeature
 * object (the same shape as local drafts). `subscribe()` attaches two RTDB
 * listeners:
 *   - `features`        -> live list of all features, normalized and sorted
 *   - `.info/connected` -> live connection flag for the UI status indicator
 *
 * Writes use `set` and `remove` with the modular SDK. There is NO
 * authentication in this template: access is controlled entirely by the
 * development rules in `firebase/database.rules.json` (open read/write under
 * `features`). See docs/FIREBASE.md before using this beyond local development.
 *
 * The database handle is resolved lazily on first use, so constructing this
 * class does not initialize Firebase and cannot crash a misconfigured app at
 * import time; failures surface via `onError` / rejected write promises.
 */
import {
  onValue,
  ref as databaseRef,
  remove as removeFromDatabase,
  set as setInDatabase,
  type Database,
} from 'firebase/database';

import type { MapFeature } from '../domain/feature';
import type { FeatureRepository, RepositorySnapshot } from './contracts';
import { describeError } from './errors';
import { getFirebaseDatabase } from './firebaseConfig';
import {
  isSafeFeatureId,
  normalizeFeature,
  normalizeFeatures,
  sortFeatures,
} from './normalizeFeature';

/** Root RTDB path holding all map features. */
export const FEATURES_ROOT = 'features';

/** RTDB special path that reports whether the client is connected. */
export const CONNECTED_INFO_PATH = '.info/connected';

export interface FirebaseFeatureRepositoryOptions {
  /**
   * Optional RTDB instance. Defaults to the shared database from
   * `getFirebaseDatabase()`; inject a fake or a separately initialized database
   * in tests / advanced setups.
   */
  database?: Database;
}

function featurePath(id: string): string {
  return `${FEATURES_ROOT}/${id}`;
}

export class FirebaseFeatureRepository implements FeatureRepository {
  readonly mode = 'firebase' as const;

  private database: Database | null;

  constructor(options: FirebaseFeatureRepositoryOptions = {}) {
    this.database = options.database ?? null;
  }

  /**
   * Subscribes to live features and connection state. Returns an unsubscribe
   * function that detaches BOTH RTDB listeners and ignores any late callbacks.
   * Read/permission failures are reported through `onError`; the subscription
   * stays alive so RTDB can recover once connectivity returns.
   */
  subscribe(
    onData: (snapshot: RepositorySnapshot) => void,
    onError: (error: Error) => void,
  ): () => void {
    let database: Database;
    try {
      database = this.resolveDatabase();
    } catch (error) {
      this.reportError(
        onError,
        `Gagal menghubungkan ke Firebase Realtime Database: ${describeError(error)}`,
      );
      return () => undefined;
    }

    let active = true;
    let features: MapFeature[] = [];
    let connected = false;
    const unsubscribers: Array<() => void> = [];

    const cleanup = (): void => {
      for (const unsubscribe of unsubscribers.splice(0)) {
        try {
          unsubscribe();
        } catch {
          // Ignore SDK cleanup errors; the subscription is being discarded.
        }
      }
    };

    const onReadError = (prefix: string) => (error: unknown): void => {
      if (!active) return;
      this.reportError(onError, `${prefix}: ${describeError(error)}`);
    };

    const emit = (): void => {
      if (!active) return;
      const snapshot: RepositorySnapshot = { features: [...features], connected };
      try {
        onData(snapshot);
      } catch {
        // A faulty UI listener must not break the RTDB event stream.
      }
    };

    try {
      unsubscribers.push(
        onValue(
          databaseRef(database, FEATURES_ROOT),
          (snapshot) => {
            if (!active) return;
            try {
              // Keyed records use their RTDB key as id, so normalization keeps
              // the emitted ids aligned with `features/{id}`.
              features = sortFeatures(normalizeFeatures(snapshot.val()));
            } catch (error) {
              onReadError(
                'Gagal memproses data fitur dari Firebase Realtime Database',
              )(error);
              return;
            }
            emit();
          },
          onReadError('Gagal membaca data fitur dari Firebase Realtime Database'),
        ),
      );

      unsubscribers.push(
        onValue(
          databaseRef(database, CONNECTED_INFO_PATH),
          (snapshot) => {
            if (!active) return;
            connected = snapshot.val() === true;
            emit();
          },
          onReadError('Gagal memantau status koneksi Firebase Realtime Database'),
        ),
      );
    } catch (error) {
      // Synchronous registration failure (e.g. malformed database URL handled
      // earlier, or SDK misuse): detach anything already registered and report.
      active = false;
      cleanup();
      this.reportError(
        onError,
        `Gagal berlangganan Firebase Realtime Database: ${describeError(error)}`,
      );
      return () => undefined;
    }

    return () => {
      if (!active) return;
      active = false;
      cleanup();
    };
  }

  /**
   * Creates or replaces a feature at `features/{id}`. The feature is
   * normalized first (id/name/color/timestamps/coordinates), then written as a
   * complete object with `set`. Rejects with a readable message on invalid
   * input or write failure.
   */
  async upsert(feature: MapFeature): Promise<void> {
    const normalized = normalizeFeature(feature);
    if (!normalized) {
      throw new Error(
        'Fitur tidak valid: periksa tipe, koordinat, warna, dan id fitur sebelum menyimpan ke Firebase.',
      );
    }

    try {
      const database = this.resolveDatabase();
      await setInDatabase(
        databaseRef(database, featurePath(normalized.id)),
        normalized,
      );
    } catch (error) {
      throw new Error(
        `Gagal menyimpan fitur ke Firebase Realtime Database: ${describeError(error)}`,
      );
    }
  }

  /**
   * Deletes the feature at `features/{id}`. Resolves when the id does not
   * exist (RTDB `remove` is a no-op for missing paths); rejects on unsafe ids
   * or write failure.
   */
  async remove(id: string): Promise<void> {
    const safeId = typeof id === 'string' ? id.trim() : '';
    if (!isSafeFeatureId(safeId)) {
      throw new Error(
        'Id fitur tidak valid untuk dihapus: gunakan huruf, angka, garis bawah, atau tanda hubung.',
      );
    }

    try {
      const database = this.resolveDatabase();
      await removeFromDatabase(databaseRef(database, featurePath(safeId)));
    } catch (error) {
      throw new Error(
        `Gagal menghapus fitur dari Firebase Realtime Database: ${describeError(error)}`,
      );
    }
  }

  // -- internals -----------------------------------------------------------

  private resolveDatabase(): Database {
    if (!this.database) {
      this.database = getFirebaseDatabase();
    }
    return this.database;
  }

  private reportError(onError: (error: Error) => void, message: string): void {
    try {
      onError(new Error(message));
    } catch {
      // Listener errors are ignored so they cannot break the event stream.
    }
  }
}
