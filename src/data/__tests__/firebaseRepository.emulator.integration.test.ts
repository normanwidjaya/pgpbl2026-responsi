/**
 * OPTIONAL integration spec against a REAL Firebase Realtime Database emulator.
 *
 * It is skipped unless `FIREBASE_EMULATOR_INTEGRATION=1`, so `npx vitest run
 * src/data` stays fast and offline by default.
 *
 * Quick start (see docs/FIREBASE.md for details):
 *   1. Terminal A:  npx --yes firebase-tools emulators:start --only database --project demo-petakerja
 *   2. Terminal B (PowerShell):
 *        $env:FIREBASE_EMULATOR_INTEGRATION = '1'
 *        npx vitest run src/data/__tests__/firebaseRepository.emulator.integration.test.ts
 *
 * Optional env:
 *   FIREBASE_DATABASE_EMULATOR_HOST   host[:port] of the RTDB emulator (default 127.0.0.1:9000)
 *   FIREBASE_EMULATOR_DATABASE_URL    e.g. http://127.0.0.1:9000?ns=demo-petakerja-default-rtdb
 *                                     (default: the repository fallback ?ns=demo-petakerja)
 *
 * The spec only touches `features/it_*` records that it creates itself and
 * removes them again afterwards.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  get as getValue,
  goOffline,
  ref,
  remove as removeAt,
  set,
} from 'firebase/database';

import type { PointFeature, PolylineFeature } from '../../domain/feature';
import type { RepositorySnapshot } from '../contracts';
import {
  getFirebaseDatabase,
  resetFirebaseSingletonsForTests,
} from '../firebaseConfig';
import { FirebaseFeatureRepository } from '../firebaseRepository';
import { normalizeFeature } from '../normalizeFeature';

const RUN_INTEGRATION = process.env.FIREBASE_EMULATOR_INTEGRATION === '1';

const EMULATOR_HOST =
  (
    process.env.FIREBASE_DATABASE_EMULATOR_HOST ??
    process.env.EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST ??
    '127.0.0.1:9000'
  ).trim() || '127.0.0.1:9000';

/** Only honour a database URL override when it clearly points at a local emulator. */
function localEmulatorUrl(value: string | undefined): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?([/?#]|$)/i.test(trimmed)
    ? trimmed
    : undefined;
}

const EMULATOR_DATABASE_URL = localEmulatorUrl(
  process.env.FIREBASE_EMULATOR_DATABASE_URL ??
    process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
);

const RUN_ID = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const LOCAL_ID = `it_local_${RUN_ID}`;
const REMOTE_ID = `it_remote_${RUN_ID}`;
const KEYED_ID = `it_keyed_${RUN_ID}`;
const TEST_IDS = [LOCAL_ID, REMOTE_ID, KEYED_ID] as const;

const CREATED = 1_700_000_000_000;
const UPDATED = 1_700_000_100_000;
const A = { latitude: -7.7713, longitude: 110.3778 };
const B = { latitude: -7.78, longitude: 110.38 };
const C = { latitude: -7.79, longitude: 110.39 };

async function waitFor<T>(
  description: string,
  check: () => T | undefined | false | null | Promise<T | undefined | false | null>,
  timeoutMs = 10_000,
): Promise<T> {
  const startedAt = Date.now();
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() - startedAt > timeoutMs) {
      throw new Error(`Timed out after ${timeoutMs} ms waiting for ${description}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function readRemote(id: string): Promise<unknown> {
  const snapshot = await getValue(ref(getFirebaseDatabase(), `features/${id}`));
  return snapshot.val();
}

describe.skipIf(!RUN_INTEGRATION)(
  'FirebaseFeatureRepository — real RTDB emulator integration',
  () => {
    beforeAll(() => {
      resetFirebaseSingletonsForTests();

      // Always target the local emulator, never a production database that may
      // happen to be configured in the shell or in a loaded .env file.
      delete process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL;
      process.env.EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST = EMULATOR_HOST;
      if (EMULATOR_DATABASE_URL) {
        process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL = EMULATOR_DATABASE_URL;
      }
    });

    afterAll(async () => {
      try {
        const database = getFirebaseDatabase();
        await Promise.allSettled(
          TEST_IDS.map((id) => removeAt(ref(database, `features/${id}`))),
        );
        // Close the websocket so the Vitest worker can exit cleanly.
        goOffline(database);
      } catch {
        // Emulator/initialization unavailable: nothing to clean up.
      }
      resetFirebaseSingletonsForTests();
    });

    it(
      'syncs features and connection state in both directions with a real emulator',
      async () => {
        const repository = new FirebaseFeatureRepository();
        const snapshots: RepositorySnapshot[] = [];
        const errors: Error[] = [];
        const unsubscribe = repository.subscribe(
          (snapshot) => snapshots.push(snapshot),
          (error) => errors.push(error),
        );

        try {
          // 1. `.info/connected` reaches the UI as connected: true.
          await waitFor(
            'the emulator connection (.info/connected === true)',
            () => snapshots.at(-1)?.connected === true,
          );
          expect(errors).toEqual([]);

          // 2. A different client writes directly through the SDK.
          const remote: PointFeature = {
            id: REMOTE_ID,
            type: 'point',
            name: 'Titik dari klien lain',
            color: 'ocean',
            createdAt: CREATED,
            updatedAt: UPDATED,
            coordinate: A,
          };
          await set(
            ref(getFirebaseDatabase(), `features/${REMOTE_ID}`),
            normalizeFeature(remote),
          );
          await waitFor('remote feature to reach onData', () =>
            snapshots.at(-1)?.features.find((feature) => feature.id === REMOTE_ID),
          );

          // 3. Upsert through the repository is visible to the raw SDK, and
          //    normalized before it is written (trimmed name).
          const local: PolylineFeature = {
            id: LOCAL_ID,
            type: 'polyline',
            name: '  Garis Lokal  ',
            color: 'forest',
            createdAt: CREATED,
            updatedAt: UPDATED + 10,
            coordinates: [A, B, C],
          };
          await repository.upsert(local);

          const expectedLocal = normalizeFeature(local);
          expect(expectedLocal?.name).toBe('Garis Lokal');

          const storedLocal = await waitFor('upserted feature in RTDB', async () => {
            const value = await readRemote(LOCAL_ID);
            return value === null || value === undefined ? undefined : value;
          });
          expect(storedLocal).toEqual(expectedLocal);

          await waitFor('upserted feature in the subscription snapshot', () =>
            snapshots.at(-1)?.features.find((feature) => feature.id === LOCAL_ID),
          );

          // 4. Repository remove reaches the raw SDK and the snapshot.
          await repository.remove(REMOTE_ID);
          await waitFor('remote feature to be deleted from RTDB', async () => {
            const value = await readRemote(REMOTE_ID);
            return value === null ? true : undefined;
          });
          await waitFor('remote feature to disappear from onData', () =>
            snapshots.at(-1)?.features.some((feature) => feature.id === REMOTE_ID)
              ? undefined
              : true,
          );

          // 5. A deletion by another client flows back to the subscription.
          await removeAt(ref(getFirebaseDatabase(), `features/${LOCAL_ID}`));
          await waitFor('remote deletion to disappear from onData', () =>
            snapshots.at(-1)?.features.some((feature) => feature.id === LOCAL_ID)
              ? undefined
              : true,
          );

          await waitFor('upserted feature to be deleted from RTDB', async () => {
            const value = await readRemote(LOCAL_ID);
            return value === null ? true : undefined;
          });

          expect(errors).toEqual([]);
        } finally {
          unsubscribe();
        }
      },
      20_000,
    );

    it(
      'normalizes a raw record written by another client and uses its RTDB key as id',
      async () => {
        const repository = new FirebaseFeatureRepository();
        const snapshots: RepositorySnapshot[] = [];
        const errors: Error[] = [];
        const unsubscribe = repository.subscribe(
          (snapshot) => snapshots.push(snapshot),
          (error) => errors.push(error),
        );

        try {
          await waitFor(
            'the emulator connection (.info/connected === true)',
            () => snapshots.at(-1)?.connected === true,
          );

          // Raw record: no name/id discipline, invalid palette color, embedded
          // id that does not match the key. The repository must repair/ignore
          // those fields and expose the feature under its RTDB key.
          await set(ref(getFirebaseDatabase(), `features/${KEYED_ID}`), {
            id: 'ignored_embedded_id',
            type: 'point',
            name: '  Dari Klien Lain  ',
            color: 'neon',
            createdAt: CREATED,
            updatedAt: UPDATED,
            coordinate: A,
          });

          const normalized = await waitFor(
            'normalized remote record in onData',
            () =>
              snapshots
                .at(-1)
                ?.features.find((feature) => feature.id === KEYED_ID),
          );

          expect(normalized).toEqual({
            id: KEYED_ID,
            type: 'point',
            name: 'Dari Klien Lain',
            color: 'clay',
            createdAt: CREATED,
            updatedAt: UPDATED,
            coordinate: A,
          });
          expect(errors).toEqual([]);

          await removeAt(ref(getFirebaseDatabase(), `features/${KEYED_ID}`));
        } finally {
          unsubscribe();
        }
      },
      20_000,
    );
  },
);
