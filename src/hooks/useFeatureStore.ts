import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cleanFeatureName,
  describeError,
  getRepository,
  getStorageInfo,
  normalizeFeatureDescription,
  sortFeatures,
  type FeatureRepository,
  type StorageInfo,
  type StorageMode,
} from '../data';
import {
  FEATURE_TYPE_META,
  getNextFeatureName,
  type Coordinate,
  type FeatureColor,
  type FeatureType,
  type MapFeature,
} from '../domain/feature';
import { isValidCoordinate } from '../domain/geometry';
import { createFeatureId } from '../lib/id';

export interface FeaturePatch {
  name?: string;
  /** Empty string (or whitespace) removes the note. */
  description?: string;
  color?: FeatureColor;
}

export interface CreateFeatureOptions {
  /** Overrides the automatic "Titik N" / "Garis N" / "Area N" name. */
  name?: string;
  /** Optional free-form note shown as "Keterangan" in the UI. */
  description?: string;
}

export interface FeatureStore {
  features: MapFeature[];
  loading: boolean;
  connected: boolean;
  error: string | null;
  storageMode: StorageMode;
  storageInfo: StorageInfo;
  createFeature: (
    type: FeatureType,
    coordinates: Coordinate[],
    options?: CreateFeatureOptions,
  ) => Promise<MapFeature>;
  updateFeature: (id: string, patch: FeaturePatch) => Promise<MapFeature>;
  deleteFeature: (id: string) => Promise<void>;
  clearError: () => void;
}

/**
 * Adds context and translates raw SDK/network failures into actionable
 * Indonesian messages. Technical details remain visible when they are useful.
 */
function toUserFacingError(error: unknown, mode: StorageMode): Error {
  const raw = describeError(
    error,
    'Terjadi kesalahan saat mengakses penyimpanan.',
  );
  const lower = raw.toLowerCase();

  if (mode === 'local') {
    return new Error(raw);
  }

  if (
    lower.includes('permission_denied') ||
    lower.includes('permission denied')
  ) {
    return new Error(
      'Akses ditolak oleh aturan Firebase Realtime Database. Periksa aturan baca/tulis pada node features.',
    );
  }

  if (
    lower.includes('client is offline') ||
    lower.includes('network error') ||
    lower.includes('failed to fetch') ||
    lower.includes('network request failed') ||
    lower.includes('auth token') ||
    lower.includes('offline')
  ) {
    return new Error(
      'Tidak dapat terhubung ke Firebase. Periksa koneksi internet dan EXPO_PUBLIC_FIREBASE_DATABASE_URL.',
    );
  }

  return new Error(raw);
}

/**
 * Single source of truth for map features. It subscribes once to the repository
 * selected by the data layer (local drafts when Firebase is blank, Realtime
 * Database when configured), exposes realtime snapshots to React, and wraps all
 * writes so UI components never touch Firebase or AsyncStorage directly.
 */
export function useFeatureStore(): FeatureStore {
  const repository = useMemo<FeatureRepository>(() => getRepository(), []);
  const storageInfo = useMemo<StorageInfo>(() => getStorageInfo(), []);
  const [features, setFeatures] = useState<MapFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const featuresRef = useRef<MapFeature[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    setLoading(true);

    const unsubscribe = repository.subscribe(
      (snapshot) => {
        if (!active) return;
        featuresRef.current = snapshot.features;
        setFeatures(snapshot.features);
        setConnected(snapshot.connected);
        setLoading(false);
      },
      (subscriptionError) => {
        if (!active) return;
        const readable = toUserFacingError(
          subscriptionError,
          repository.mode,
        );
        setError(readable.message);
        setLoading(false);
      },
    );

    return () => {
      active = false;
      mountedRef.current = false;
      unsubscribe();
    };
  }, [repository]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const createFeature = useCallback(
    async (
      type: FeatureType,
      coordinates: Coordinate[],
      options: CreateFeatureOptions = {},
    ): Promise<MapFeature> => {
      const meta = FEATURE_TYPE_META[type];

      if (coordinates.length < meta.minCoordinates) {
        throw new Error(
          `${meta.title} membutuhkan minimal ${meta.minCoordinates} titik.`,
        );
      }
      if (!coordinates.every((coordinate) => isValidCoordinate(coordinate))) {
        throw new Error('Koordinat tidak valid. Muat ulang peta lalu coba lagi.');
      }

      const now = Date.now();
      const description = normalizeFeatureDescription(options.description);
      const requestedName = cleanFeatureName(options.name);
      const shared = {
        id: createFeatureId(),
        name:
          requestedName ||
          getNextFeatureName(featuresRef.current, type),
        color: meta.defaultColor,
        createdAt: now,
        updatedAt: now,
        ...(description ? { description } : {}),
      };
      const cleanCoordinates = coordinates.map((coordinate) => ({
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
      }));

      const feature: MapFeature =
        type === 'point'
          ? { ...shared, type: 'point', coordinate: cleanCoordinates[0] }
          : { ...shared, type, coordinates: cleanCoordinates };

      let saved: MapFeature = feature;
      try {
        await repository.upsert(feature);
      } catch (cause) {
        const readable = toUserFacingError(cause, repository.mode);
        if (mountedRef.current) setError(readable.message);
        throw readable;
      }

      // Keep the naming cursor in sync even before React flushes the next
      // snapshot, so rapid consecutive creations never reuse "Titik 1".
      const nextFeatures = sortFeatures([
        ...featuresRef.current.filter((item) => item.id !== saved.id),
        saved,
      ]);
      featuresRef.current = nextFeatures;
      if (mountedRef.current) {
        setFeatures(nextFeatures);
        setError(null);
      }
      return saved;
    },
    [repository],
  );

  const updateFeature = useCallback(
    async (id: string, patch: FeaturePatch): Promise<MapFeature> => {
      const existing = featuresRef.current.find((item) => item.id === id);
      if (!existing) {
        throw new Error('Objek tidak ditemukan. Mungkin sudah dihapus.');
      }

      let next: MapFeature = {
        ...existing,
        updatedAt: Date.now(),
      };
      if (patch.color !== undefined) {
        next = { ...next, color: patch.color };
      }
      if (patch.name !== undefined) {
        const cleanName = cleanFeatureName(patch.name);
        if (!cleanName) {
          throw new Error('Nama objek tidak boleh kosong.');
        }
        next = { ...next, name: cleanName };
      }
      if (patch.description !== undefined) {
        const cleanDescription = normalizeFeatureDescription(patch.description);
        next = { ...next, description: cleanDescription };
        if (!cleanDescription) {
          // Keep records tidy: an empty note is removed, not stored as "".
          const { description: _removed, ...withoutDescription } = next;
          next = withoutDescription as MapFeature;
        }
      }

      try {
        await repository.upsert(next);
      } catch (cause) {
        const readable = toUserFacingError(cause, repository.mode);
        if (mountedRef.current) setError(readable.message);
        throw readable;
      }

      const nextFeatures = sortFeatures(
        featuresRef.current.map((item) =>
          item.id === next.id ? next : item,
        ),
      );
      featuresRef.current = nextFeatures;
      if (mountedRef.current) {
        setFeatures(nextFeatures);
        setError(null);
      }
      return next;
    },
    [repository],
  );

  const deleteFeature = useCallback(
    async (id: string): Promise<void> => {
      try {
        await repository.remove(id);
      } catch (cause) {
        const readable = toUserFacingError(cause, repository.mode);
        if (mountedRef.current) setError(readable.message);
        throw readable;
      }

      const nextFeatures = featuresRef.current.filter(
        (item) => item.id !== id,
      );
      featuresRef.current = nextFeatures;
      if (mountedRef.current) {
        setFeatures(nextFeatures);
        setError(null);
      }
    },
    [repository],
  );

  return {
    features,
    loading,
    connected,
    error,
    storageMode: repository.mode,
    storageInfo,
    createFeature,
    updateFeature,
    deleteFeature,
    clearError,
  };
}
