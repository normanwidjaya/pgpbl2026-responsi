import { expect, test } from '@playwright/test';
import {
  finishDrawing,
  gotoApp,
  pressMapAt,
  readStoredFeatures,
  startDrawing,
} from './helpers';

const REST_URL =
  process.env.FIREBASE_EMULATOR_REST_URL ?? 'http://127.0.0.1:9000';
const NAMESPACE = 'demo-petakerja';
const REST_FEATURES_URL = `${REST_URL}/features.json?ns=${NAMESPACE}`;

interface RestFeature {
  id: string;
  type: string;
  name: string;
  color: string;
}

async function readRemoteFeatures(): Promise<Record<string, RestFeature>> {
  const response = await fetch(REST_FEATURES_URL);
  if (!response.ok) {
    throw new Error(`RTDB emulator merespons HTTP ${response.status}`);
  }
  return ((await response.json()) ?? {}) as Record<string, RestFeature>;
}

async function clearRemoteFeatures(): Promise<void> {
  const response = await fetch(REST_FEATURES_URL, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(`Gagal membersihkan emulator: HTTP ${response.status}`);
  }
}

/**
 * Optional live Firebase verification. It is skipped by default so the normal
 * E2E suite runs without any external service. To run it:
 *
 *   1. Start the RTDB emulator (docs/FIREBASE.md §7).
 *   2. Build a Firebase-mode export:
 *        EXPO_PUBLIC_FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000
 *        npx expo export --platform web --output-dir dist-firebase
 *   3. Serve it on port 8083: npx expo serve dist-firebase --port 8083
 *   4. E2E_FIREBASE=1 E2E_BASE_URL=http://127.0.0.1:8083 E2E_NO_WEBSERVER=1 \
 *        npx playwright test e2e/firebase.spec.ts --project=mobile
 *
 * It proves that the UI writes real objects to /features/{id}, that a second
 * client receives create/update/delete events in realtime, and that local
 * drafts are not silently used in Firebase mode.
 */
test('Firebase RTDB: write, realtime rename/recolor, cross-client delete', async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  test.skip(
    process.env.E2E_FIREBASE !== '1',
    'Set E2E_FIREBASE=1 with the RTDB emulator running (see docs/FIREBASE.md §7).',
  );
  test.skip(
    testInfo.project.name !== 'mobile',
    'Cross-device test needs only one project; it opens its own laptop context.',
  );

  const origin = baseURL ?? 'http://127.0.0.1:8083';
  const errorsA: string[] = [];
  const errorsB: string[] = [];
  page.on('pageerror', (error) => errorsA.push(error.message));

  await clearRemoteFeatures();
  await gotoApp(page);
  await expect(page.getByTestId('storage-badge')).toContainText('Tersambung', {
    timeout: 25_000,
  });
  await expect(page.getByTestId('empty-state')).toBeVisible();
  expect(await readStoredFeatures(page)).toEqual([]);

  // Client A (phone) creates a point through the real UI.
  await startDrawing(page, 'point', true);
  await pressMapAt(page, 0.34, 0.48, true);
  await expect(page.getByTestId('draw-progress')).toContainText(
    '1 titik ditambahkan',
  );
  await finishDrawing(page, true);
  await expect(page.getByTestId('detail-name')).toHaveText('Titik 1');

  // The object must exist in the Realtime Database, not just in local state.
  await expect
    .poll(async () => Object.keys(await readRemoteFeatures()).length, {
      timeout: 15_000,
    })
    .toBe(1);
  const remotePoint = Object.values(await readRemoteFeatures())[0];
  expect(remotePoint).toMatchObject({
    type: 'point',
    name: 'Titik 1',
    color: 'clay',
  });
  // Firebase mode must not mirror data into the local-draft store.
  expect(await readStoredFeatures(page)).toEqual([]);

  // Client B (laptop) joins later and should see the existing point live.
  const contextB = await browser.newContext({
    baseURL: origin,
    viewport: { width: 1440, height: 900 },
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  });
  const pageB = await contextB.newPage();
  pageB.on('pageerror', (error) => errorsB.push(error.message));
  await gotoApp(pageB);
  await expect(pageB.getByTestId('storage-card')).toContainText(
    'Firebase tersambung',
    { timeout: 25_000 },
  );
  await expect(pageB.getByText('Titik 1', { exact: true })).toBeVisible();

  // B renames the point → A's open detail must update without a reload.
  await pageB.getByRole('button', { name: 'Buka detail Titik 1' }).click();
  await expect(pageB.getByTestId('detail-name')).toHaveText('Titik 1');
  await pageB.getByTestId('detail-rename').click();
  await pageB.getByTestId('feature-name-input').fill('Pos Lapangan');
  await pageB.getByTestId('feature-form-submit').click();
  await expect(pageB.getByTestId('feature-form-dialog')).toBeHidden();
  await expect(pageB.getByTestId('detail-name')).toHaveText('Pos Lapangan');
  await expect(page.getByTestId('detail-name')).toHaveText('Pos Lapangan', {
    timeout: 15_000,
  });

  // B changes the colour → RTDB and A both receive it.
  await pageB.getByTestId('color-plum').click();
  await expect
    .poll(
      async () => Object.values(await readRemoteFeatures())[0]?.color,
      { timeout: 15_000 },
    )
    .toBe('plum');
  await expect(page.locator('.pk-pin__outline')).toHaveAttribute(
    'fill',
    '#8558A6',
    { timeout: 15_000 },
  );

  // B deletes → A's selection clears and the empty state returns, live.
  await pageB.getByTestId('detail-delete').click();
  await expect(pageB.getByTestId('confirm-dialog')).toBeVisible();
  await pageB.getByTestId('confirm-delete').click();
  await expect(pageB.getByTestId('confirm-dialog')).toBeHidden();
  await expect(pageB.getByTestId('empty-state')).toBeVisible();
  await expect
    .poll(async () => await readRemoteFeatures(), { timeout: 15_000 })
    .toEqual({});
  await expect(page.getByTestId('feature-detail')).toHaveCount(0, {
    timeout: 15_000,
  });
  await expect(page.getByTestId('empty-state')).toBeVisible({
    timeout: 15_000,
  });

  // A final persistence check: create from B, reload A, still present.
  await pageB.getByTestId('create-point').click();
  await pressMapAt(pageB, 0.4, 0.5, false);
  await finishDrawing(pageB, false);
  await expect(pageB.getByTestId('detail-name')).toHaveText('Titik 1');
  await expect
    .poll(async () => Object.keys(await readRemoteFeatures()).length, {
      timeout: 15_000,
    })
    .toBe(1);
  await gotoApp(page);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expect(page.getByText('Titik 1', { exact: true })).toBeVisible();

  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
  await contextB.close();
});
