/**
 * Local-draft repository: persists features on the device while Firebase is
 * not configured. On web, AsyncStorage is backed by `localStorage` under the
 * key `petakerja:features:v1` (see STORAGE_KEYS).
 *
 * Guarantees:
 *  - Every snapshot has `connected: false` (there is no remote connection).
 *  - Multiple listeners can subscribe; all receive the same updates.
 *  - Writes are serialized so concurrent upserts/removes cannot clobber each
 *    other (the in-memory state and the persisted JSON always agree).
 *  - Corrupt JSON is tolerated: it is treated as "no drafts" and replaced by
 *    the next successful write. Real I/O failures are reported via `onError`
 *    and rejected from the write call, without changing in-memory state.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { MapFeature } from '../domain/feature';
import {
  STORAGE_KEYS,
  type FeatureRepository,
  type RepositorySnapshot,
} from './contracts';
import { describeError } from './errors';
import {
  isSafeFeatureId,
  normalizeFeature,
  normalizeFeatures,
  sortFeatures,
} from './normalizeFeature';

/** Minimal storage surface used by the repository (AsyncStorage satisfies it). */
export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface LocalFeatureRepositoryOptions {
  /** Injectable storage for tests or a different persistence backend. */
  storage?: KeyValueStorage;
  /** Defaults to STORAGE_KEYS.features. */
  storageKey?: string;
}

interface LocalListener {
  onData: (snapshot: RepositorySnapshot) => void;
  onError: (error: Error) => void;
}

/**
 * Parses the JSON persisted by the repository. Never throws: malformed JSON or
 * unexpected shapes (including single-feature objects) are normalized, and
 * unreadable content simply yields an empty list.
 */
export function parseStoredFeatures(serialized: string | null): MapFeature[] {
  if (serialized === null || serialized.trim() === '') return [];
  try {
    return sortFeatures(normalizeFeatures(JSON.parse(serialized) as unknown));
  } catch {
    return [];
  }
}

export class LocalFeatureRepository implements FeatureRepository {
  readonly mode = 'local' as const;

  private readonly storage: KeyValueStorage;
  private readonly storageKey: string;
  private features: MapFeature[] = [];
  private readonly listeners = new Set<LocalListener>();
  private loadPromise: Promise<void> | null = null;
  private loaded = false;
  /** Tail of the write queue; never rejects so one failed write cannot poison the queue. */
  private writeTail: Promise<void> = Promise.resolve();

  constructor(options: LocalFeatureRepositoryOptions = {}) {
    this.storage = options.storage ?? AsyncStorage;
    this.storageKey = options.storageKey ?? STORAGE_KEYS.features;
  }

  subscribe(
    onData: (snapshot: RepositorySnapshot) => void,
    onError: (error: Error) => void,
  ): () => void {
    const listener: LocalListener = { onData, onError };
    this.listeners.add(listener);

    if (this.loaded) {
      // Cached data is delivered synchronously, like a Realtime Database
      // listener that already has a local cache.
      this.deliver(listener, this.snapshot());
    } else {
      void this.ensureLoaded();
    }

    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Creates or replaces a feature by id. Resolves after the new list has been
   * persisted and broadcast; rejects (leaving state untouched) on invalid
   * input or storage failure.
   */
  upsert(feature: MapFeature): Promise<void> {
    const normalized = normalizeFeature(feature);
    if (!normalized) {
      return Promise.reject(
        new Error(
          'Fitur tidak valid: periksa tipe, koordinat, warna, dan id fitur sebelum menyimpan.',
        ),
      );
    }

    return this.enqueue(async () => {
      await this.ensureLoaded();
      const next = sortFeatures([
        ...this.features.filter((item) => item.id !== normalized.id),
        normalized,
      ]);
      await this.persist(next);
    });
  }

  /**
   * Deletes a feature by id. Resolves without writing when the id does not
   * exist; rejects on an unsafe id or storage failure.
   */
  remove(id: string): Promise<void> {
    const safeId = typeof id === 'string' ? id.trim() : '';
    if (!isSafeFeatureId(safeId)) {
      return Promise.reject(
        new Error('Id fitur tidak valid: gunakan huruf, angka, garis bawah, atau tanda hubung.'),
      );
    }

    return this.enqueue(async () => {
      await this.ensureLoaded();
      const next = this.features.filter((item) => item.id !== safeId);
      if (next.length === this.features.length) return; // Nothing to delete.
      await this.persist(sortFeatures(next));
    });
  }

  /** Current in-memory snapshot (empty until the first load completes). */
  getSnapshot(): RepositorySnapshot {
    return this.snapshot();
  }

  /**
   * Resolves once stored drafts have been read and the initial snapshot has
   * been emitted. Never rejects. Not part of FeatureRepository; handy for tests
   * and boot screens.
   */
  whenReady(): Promise<void> {
    return this.ensureLoaded();
  }

  // -- internals -----------------------------------------------------------

  private snapshot(): RepositorySnapshot {
    return { features: [...this.features], connected: false };
  }

  private ensureLoaded(): Promise<void> {
    if (!this.loadPromise) {
      this.loadPromise = this.load();
    }
    return this.loadPromise;
  }

  private async load(): Promise<void> {
    let stored: MapFeature[] = [];
    try {
      const serialized = await this.storage.getItem(this.storageKey);
      stored = parseStoredFeatures(serialized);
    } catch (error) {
      // Unreadable storage: start empty, tell listeners, and stay usable so
      // the next write can repair the storage.
      this.reportError(
        'Gagal membaca draf lokal dari penyimpanan perangkat.',
        error,
      );
    }
    this.features = stored;
    this.loaded = true;
    this.emit();
  }

  /**
   * Serializes writes. Each operation starts only after the previous one has
   * settled (success or failure); the returned promise reflects its own
   * outcome only, while `writeTail` swallows rejections so the queue keeps
   * moving after a failed write.
   */
  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writeTail.then(operation);
    this.writeTail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async persist(next: MapFeature[]): Promise<void> {
    try {
      await this.storage.setItem(this.storageKey, JSON.stringify(next));
    } catch (error) {
      throw new Error(
        `Gagal menyimpan draf lokal ke penyimpanan perangkat: ${describeError(error)}`,
      );
    }
    // Commit only after the write succeeded so memory always mirrors storage.
    this.features = next;
    this.emit();
  }

  private emit(): void {
    for (const listener of [...this.listeners]) {
      this.deliver(listener, this.snapshot());
    }
  }

  private deliver(listener: LocalListener, snapshot: RepositorySnapshot): void {
    try {
      listener.onData(snapshot);
    } catch {
      // A faulty UI listener must not break persistence or other listeners.
    }
  }

  private reportError(message: string, error: unknown): void {
    const wrapped = new Error(`${message} ${describeError(error)}`.trim());
    for (const listener of [...this.listeners]) {
      try {
        listener.onError(wrapped);
      } catch {
        // Listener errors are ignored for the same reason as in deliver().
      }
    }
  }
}
