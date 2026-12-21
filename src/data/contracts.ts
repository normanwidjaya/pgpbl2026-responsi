import type { MapFeature } from '../domain/feature';

export type StorageMode = 'local' | 'firebase';

export interface RepositorySnapshot {
  features: MapFeature[];
  /** False while Firebase is reconnecting or when local storage is active. */
  connected: boolean;
}

/**
 * The app only talks to this interface, so swapping local drafts for Firebase
 * (or a future backend) never touches the UI.
 */
export interface FeatureRepository {
  readonly mode: StorageMode;
  /**
   * Starts listening for feature changes and returns an unsubscribe function.
   * Implementations may call `onData` immediately with cached data.
   */
  subscribe(
    onData: (snapshot: RepositorySnapshot) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Creates or replaces a feature by id. */
  upsert(feature: MapFeature): Promise<void>;
  /** Deletes a feature by id. Resolves when the id does not exist. */
  remove(id: string): Promise<void>;
}

export const STORAGE_KEYS = {
  features: 'petakerja:features:v1',
} as const;
