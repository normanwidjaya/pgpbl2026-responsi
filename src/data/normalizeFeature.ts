/**
 * Defensive normalization for map features coming from untrusted / evolving
 * storage: browser localStorage, the Firebase Realtime Database, or older app
 * versions. Nothing in this module throws on malformed input — invalid records
 * are simply skipped, and recoverable fields fall back to sensible defaults.
 *
 * Supported raw shapes:
 *  - a single feature object (e.g. `{ id, type: 'point', coordinate, ... }`)
 *  - an array of feature objects (local drafts JSON)
 *  - an RTDB object-of-records keyed by feature id, e.g.
 *    `{ ftr_abc: { type: 'polyline', coordinates: [...], ... } }`
 *
 * For keyed records the RTDB key is treated as the authoritative id (unless it
 * is a numeric array index, as RTDB may return array-like objects for legacy
 * arrays). That keeps `features/{key}` consistent with what `remove(id)` and
 * `upsert(feature)` address.
 */
import {
  FEATURE_TYPE_META,
  MAX_FEATURE_DESCRIPTION_LENGTH,
  MAX_FEATURE_NAME_LENGTH,
  isFeatureColor,
  isFeatureType,
  type Coordinate,
  type FeatureColor,
  type FeatureType,
  type MapFeature,
} from '../domain/feature';
import { isValidCoordinate } from '../domain/geometry';

/** Longest feature id accepted. RTDB keys are limited to 768 bytes; 128 is plenty. */
export const MAX_FEATURE_ID_LENGTH = 128;

// Kept as a re-export for callers that already import it from this module.
export { MAX_FEATURE_NAME_LENGTH };

/**
 * RTDB-safe id: non-empty, at most 128 chars, only letters/digits/_/-.
 * Forbids `. # $ [ ] /` and control characters, which RTDB rejects in keys.
 */
const SAFE_FEATURE_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

/** Keys that RTDB uses for array-like data (objects with dense integer keys). */
const NUMERIC_KEY_PATTERN = /^\d+$/;

/** Collapse control characters and whitespace runs inside a name. */
const WHITESPACE_RUN_PATTERN = /[\u0000-\u001F\u007F\s]+/g;

export interface NormalizeFeatureContext {
  /**
   * RTDB key of the record when normalizing an object-of-records. For
   * non-numeric keys it overrides `raw.id`; for numeric keys (legacy arrays)
   * `raw.id` wins and the key is only a last-resort fallback.
   */
  key?: string;
  /**
   * Timestamp (ms) used when both `createdAt` and `updatedAt` are unusable.
   * Defaults to `Date.now()`. Inject a fixed value in tests for determinism.
   */
  now?: number;
}

export interface NormalizeFeaturesContext {
  /** See {@link NormalizeFeatureContext.now}. */
  now?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** True for a non-empty id made only of RTDB-safe characters. */
export function isSafeFeatureId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_FEATURE_ID_PATTERN.test(value);
}

/**
 * Resolves the id for a record. The RTDB key wins for normal (non-numeric)
 * keys so that the in-memory id always points at the record's real location.
 */
function resolveFeatureId(raw: Record<string, unknown>, key?: string): string | null {
  if (
    typeof key === 'string' &&
    isSafeFeatureId(key) &&
    !NUMERIC_KEY_PATTERN.test(key)
  ) {
    return key;
  }
  if (isSafeFeatureId(raw.id)) return raw.id;
  // Last resort: numeric array-index keys without an embedded id (legacy arrays).
  if (typeof key === 'string' && isSafeFeatureId(key)) return key;
  return null;
}

/**
 * Cleans a name typed by a user: collapses whitespace, trims, and caps the
 * length. Returns an empty string when nothing usable remains, so callers can
 * decide whether to reject the input or fall back to a default name.
 */
export function cleanFeatureName(value: unknown): string {
  if (typeof value !== 'string') return '';
  const cleaned = value.replace(WHITESPACE_RUN_PATTERN, ' ').trim();
  if (cleaned.length === 0) return '';
  return cleaned.length > MAX_FEATURE_NAME_LENGTH
    ? cleaned.slice(0, MAX_FEATURE_NAME_LENGTH).trimEnd()
    : cleaned;
}

/**
 * Cleans an optional note ("Keterangan"). Line breaks are kept because people
 * write short lists in notes, but control characters and runaway spacing are
 * removed. Returns undefined for missing, blank, or non-string values so the
 * field is simply omitted from stored records.
 */
export function normalizeFeatureDescription(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (cleaned.length === 0) return undefined;
  return cleaned.length > MAX_FEATURE_DESCRIPTION_LENGTH
    ? cleaned.slice(0, MAX_FEATURE_DESCRIPTION_LENGTH).trimEnd()
    : cleaned;
}

function normalizeName(value: unknown, type: FeatureType): string {
  // "Titik", "Garis", or "Area" — the same short labels used across the UI.
  return cleanFeatureName(value) || FEATURE_TYPE_META[type].label;
}

function normalizeColor(value: unknown, type: FeatureType): FeatureColor {
  return isFeatureColor(value) ? value : FEATURE_TYPE_META[type].defaultColor;
}

/** Accepts finite, non-negative numbers and plain numeric strings. */
function toTimestamp(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim())) {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
}

function normalizeCoordinate(value: unknown): Coordinate | null {
  if (!isValidCoordinate(value)) return null;
  return { latitude: value.latitude, longitude: value.longitude };
}

/**
 * RTDB can return an array with holes as `{ "0": ..., "2": ... }`. Accept that
 * shape for vertex lists and restore index order. Returns null when the value
 * is neither an array nor an index-keyed object.
 */
function toVertexSequence(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return null;
  const keys = Object.keys(value);
  if (keys.length === 0) return [];
  if (!keys.every((key) => NUMERIC_KEY_PATTERN.test(key))) return null;
  return keys
    .map((key) => ({ key, index: Number(key) }))
    .sort((a, b) => a.index - b.index)
    .map(({ key }) => value[key]);
}

/**
 * Normalizes one raw record into a valid {@link MapFeature}, or returns null
 * when the record cannot be repaired safely. Never throws.
 */
export function normalizeFeature(
  raw: unknown,
  context: NormalizeFeatureContext = {},
): MapFeature | null {
  if (!isRecord(raw)) return null;
  if (!isFeatureType(raw.type)) return null;
  const type = raw.type;

  const id = resolveFeatureId(raw, context.key);
  if (!id) return null;

  const now =
    typeof context.now === 'number' && Number.isFinite(context.now)
      ? context.now
      : Date.now();
  // Recover a missing createdAt from updatedAt and vice versa before falling
  // back to "now"; invalid timestamps are ignored.
  const createdAt = toTimestamp(raw.createdAt) ?? toTimestamp(raw.updatedAt) ?? now;
  const updatedAt = toTimestamp(raw.updatedAt) ?? createdAt;
  const description = normalizeFeatureDescription(raw.description);

  const meta = {
    id,
    name: normalizeName(raw.name, type),
    color: normalizeColor(raw.color, type),
    createdAt,
    updatedAt,
    ...(description ? { description } : {}),
  };

  if (type === 'point') {
    // The canonical shape stores `coordinate`; accepting `coordinates[0]`
    // lets older/alternative records survive instead of being dropped.
    const rawCoordinate =
      raw.coordinate !== undefined
        ? raw.coordinate
        : Array.isArray(raw.coordinates)
          ? raw.coordinates[0]
          : undefined;
    const coordinate = normalizeCoordinate(rawCoordinate);
    if (!coordinate) return null;
    return { ...meta, type: 'point', coordinate };
  }

  const sequence = toVertexSequence(raw.coordinates);
  if (!sequence) return null;

  // Drop unusable vertices, then enforce the minimum vertex count for the type
  // (polyline: 2, polygon: 3). Extra malformed entries never throw.
  const coordinates = sequence
    .map(normalizeCoordinate)
    .filter((coordinate): coordinate is Coordinate => coordinate !== null);
  if (coordinates.length < FEATURE_TYPE_META[type].minCoordinates) return null;

  return type === 'polyline'
    ? { ...meta, type: 'polyline', coordinates }
    : { ...meta, type: 'polygon', coordinates };
}

/**
 * Normalizes an array, a single feature, or an RTDB object-of-records into a
 * list of valid features. Invalid entries are skipped; the result keeps input
 * order, so call {@link sortFeatures} before showing it in the UI. Never throws.
 */
export function normalizeFeatures(
  raw: unknown,
  context: NormalizeFeaturesContext = {},
): MapFeature[] {
  const features: MapFeature[] = [];
  const add = (value: unknown, key?: string): void => {
    const feature = normalizeFeature(
      value,
      key === undefined ? { now: context.now } : { now: context.now, key },
    );
    if (feature) features.push(feature);
  };

  if (Array.isArray(raw)) {
    for (const value of raw) add(value);
    return features;
  }

  if (!isRecord(raw)) return features;

  // A single feature object (rather than a map of id -> feature).
  if (isFeatureType(raw.type)) {
    add(raw);
    return features;
  }

  for (const [key, value] of Object.entries(raw)) add(value, key);
  return features;
}

/**
 * Display order shared by both repositories: most recently updated first,
 * then most recently created, with a stable id tie-breaker. Returns a new
 * array and does not mutate the input.
 */
export function sortFeatures(features: readonly MapFeature[]): MapFeature[] {
  return [...features].sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    if (b.createdAt !== a.createdAt) return b.createdAt - a.createdAt;
    return a.id.localeCompare(b.id);
  });
}
