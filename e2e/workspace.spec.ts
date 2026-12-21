import { expect, test } from '@playwright/test';
import {
  DEMO_FEATURES,
  expectStoredCount,
  finishDrawing,
  gotoApp,
  isTouchProject,
  openFinishForm,
  openDetail,
  press,
  pressHitPath,
  pressMapAt,
  readStoredFeatures,
  seedLocalFeatures,
  startDrawing,
} from './helpers';

/**
 * Full create → persist → edit → delete flow, exercised with touch input on
 * phones/tablets and mouse input on the laptop layout. It runs against the
 * production web export, so it also guards CSS bundling and local storage.
 */
test('point, polyline, polygon: create, edit, persist, delete', async ({
  page,
}, testInfo) => {
  const touch = isTouchProject(testInfo.project.name);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await gotoApp(page);
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await expect(
    page.getByTestId('storage-badge').or(page.getByTestId('storage-card')),
  ).toBeVisible();

  // --- Firebase connection status ------------------------------------------
  await press(
    page.getByTestId('storage-badge').or(page.getByTestId('storage-card')),
    touch,
  );
  const statusDialog = page.getByTestId('guide-dialog');
  await expect(statusDialog).toBeVisible();
  await expect(statusDialog.getByText('Status Firebase')).toBeVisible();
  await expect(
    statusDialog.getByText('Belum terhubung ke Firebase'),
  ).toBeVisible();
  // The old Firebase tutorial is gone: only the connection status remains.
  await expect(statusDialog).not.toContainText('EXPO_PUBLIC_FIREBASE_DATABASE_URL');
  await expect(statusDialog).not.toContainText('Siapkan Realtime Database');
  await expect(statusDialog).not.toContainText('Variabel lingkungan');
  await press(page.getByTestId('guide-close'), touch);
  await expect(statusDialog).toBeHidden();

  // --- 1. Point ------------------------------------------------------------
  let errorCount = pageErrors.length;
  await startDrawing(page, 'point', touch);
  await expect(page.getByTestId('draw-finish')).toBeDisabled();
  await pressMapAt(page, 0.34, 0.48, touch);
  await expect(page.getByTestId('draw-progress')).toContainText(
    '1 titik ditambahkan',
  );
  await expect(page.getByTestId('draw-finish')).toBeEnabled();
  await expect(page.locator('.sp-pin')).toHaveCount(1);

  // The form is optional to fill in, not optional to dismiss: closing it
  // returns to the pending point without saving anything.
  await openFinishForm(page, touch);
  await expect(page.getByTestId('feature-name-input')).toHaveValue('Titik 1');
  await expect(page.getByTestId('feature-description-input')).toHaveValue('');
  await press(page.getByTestId('feature-form-cancel'), touch);
  await expect(page.getByTestId('feature-form-dialog')).toBeHidden();
  await expect(page.getByTestId('draw-progress')).toContainText(
    '1 titik ditambahkan',
  );
  await expectStoredCount(page, 0);

  await finishDrawing(page, touch);
  await expect(page.getByTestId('detail-name')).toHaveText('Titik 1');
  await expectStoredCount(page, 1);
  expect(pageErrors.slice(errorCount)).toEqual([]);

  let stored = await readStoredFeatures(page);
  expect(stored[0]).toMatchObject({
    type: 'point',
    name: 'Titik 1',
    color: 'clay',
  });
  expect(stored[0]).not.toHaveProperty('description');
  if (stored[0].type !== 'point') throw new Error('expected point');
  expect(stored[0].coordinate.latitude).toBeGreaterThan(-7.79);
  expect(stored[0].coordinate.latitude).toBeLessThan(-7.75);
  expect(stored[0].coordinate.longitude).toBeGreaterThan(110.36);
  expect(stored[0].coordinate.longitude).toBeLessThan(110.4);
  await expect(page.locator('.sp-pin')).toHaveCount(1);
  await expect(page.locator('.sp-pin')).toHaveAttribute('data-selected', 'true');

  // --- 2. Polyline ---------------------------------------------------------
  await press(page.getByTestId('detail-back'), touch);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await startDrawing(page, 'polyline', touch);
  await expect(page.getByTestId('draw-finish')).toBeDisabled();

  await pressMapAt(page, 0.26, 0.44, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('1 dari 2 titik');
  await expect(page.getByTestId('draw-finish')).toBeDisabled();

  await pressMapAt(page, 0.48, 0.34, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('2 titik · siap');
  await expect(page.getByTestId('draw-finish')).toBeEnabled();

  await pressMapAt(page, 0.66, 0.5, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('3 titik · siap');

  // Undo the third vertex, then add it again to prove editing works pre-save.
  await press(page.getByTestId('draw-undo'), touch);
  await expect(page.getByTestId('draw-progress')).toContainText('2 titik · siap');
  await pressMapAt(page, 0.64, 0.53, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('3 titik · siap');

  await finishDrawing(page, touch);
  await expect(page.getByTestId('detail-name')).toHaveText('Garis 1');
  await expectStoredCount(page, 2);
  stored = await readStoredFeatures(page);
  const line = stored.find((feature) => feature.type === 'polyline');
  expect(line).toBeDefined();
  if (!line || line.type !== 'polyline') throw new Error('expected polyline');
  expect(line.coordinates).toHaveLength(3);
  expect(line.color).toBe('forest');
  await expect(page.getByTestId('feature-detail').getByText('Panjang')).toBeVisible();
  await expect(page.locator('.sp-hit')).toHaveCount(1);

  // --- 3. Polygon ----------------------------------------------------------
  await press(page.getByTestId('detail-back'), touch);
  await startDrawing(page, 'polygon', touch);
  await pressMapAt(page, 0.26, 0.38, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('1 dari 3 titik');
  await expect(page.getByTestId('draw-finish')).toBeDisabled();
  await pressMapAt(page, 0.52, 0.3, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('2 dari 3 titik');
  await pressMapAt(page, 0.66, 0.48, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('3 titik · siap');
  await expect(page.getByTestId('draw-finish')).toBeEnabled();
  await pressMapAt(page, 0.42, 0.58, touch);
  await expect(page.getByTestId('draw-progress')).toContainText('4 titik · siap');
  await finishDrawing(page, touch);
  await expect(page.getByTestId('detail-name')).toHaveText('Area 1');
  await expectStoredCount(page, 3);
  stored = await readStoredFeatures(page);
  const polygon = stored.find((feature) => feature.type === 'polygon');
  expect(polygon).toBeDefined();
  if (!polygon || polygon.type !== 'polygon') throw new Error('expected polygon');
  expect(polygon.coordinates).toHaveLength(4);
  expect(polygon.color).toBe('ocean');
  await expect(page.getByTestId('feature-detail').getByText('Luas', { exact: true })).toBeVisible();
  await expect(page.getByTestId('feature-detail').getByText('Keliling', { exact: true })).toBeVisible();
  await expect(page.locator('.sp-hit')).toHaveCount(2);
  await expect(page.locator('.sp-pin')).toHaveCount(1);

  // --- 4. Reload: local drafts survive ------------------------------------
  await gotoApp(page);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expect(page.getByText('Titik 1', { exact: true })).toBeVisible();
  await expect(page.getByText('Garis 1', { exact: true })).toBeVisible();
  await expect(page.getByText('Area 1', { exact: true })).toBeVisible();
  await expectStoredCount(page, 3);

  // --- 5. Rename -----------------------------------------------------------
  await openDetail(page, 'Garis 1', touch);
  await press(page.getByTestId('detail-rename'), touch);
  const editDialog = page.getByTestId('feature-form-dialog');
  await expect(editDialog).toBeVisible();
  const nameInput = page.getByTestId('feature-name-input');
  await expect(nameInput).toBeFocused();
  await nameInput.fill('Rute Kampus');
  await press(page.getByTestId('feature-form-submit'), touch);
  await expect(editDialog).toBeHidden();
  await expect(page.getByTestId('detail-name')).toHaveText('Rute Kampus');
  await expect
    .poll(async () => {
      const features = await readStoredFeatures(page);
      return features.find((feature) => feature.type === 'polyline')?.name;
    })
    .toBe('Rute Kampus');

  // Empty rename is rejected inline without writing.
  await press(page.getByTestId('detail-rename'), touch);
  await expect(editDialog).toBeVisible();
  await page.getByTestId('feature-name-input').fill('   ');
  await press(page.getByTestId('feature-form-submit'), touch);
  await expect(page.getByTestId('feature-name-error')).toContainText(
    'tidak boleh kosong',
  );
  await press(page.getByTestId('feature-form-cancel'), touch);
  await expect(editDialog).toBeHidden();

  // --- 6. Recolor + camera focus ------------------------------------------
  await press(page.getByTestId('color-ocean'), touch);
  await expect
    .poll(async () => {
      const features = await readStoredFeatures(page);
      return features.find((feature) => feature.type === 'polyline')?.color;
    })
    .toBe('ocean');

  const zoomBefore = Number(
    await page.getByTestId('map-canvas').getAttribute('data-zoom'),
  );
  // Zoom out first so the focus action has room to prove it refits the line.
  await press(page.getByTestId('map-zoom-out'), touch);
  await press(page.getByTestId('map-zoom-out'), touch);
  await expect
    .poll(async () =>
      Number(await page.getByTestId('map-canvas').getAttribute('data-zoom')),
    )
    .toBeLessThan(zoomBefore);
  const zoomedOutZoom = Number(
    await page.getByTestId('map-canvas').getAttribute('data-zoom'),
  );
  await press(page.getByTestId('detail-focus'), touch);
  await expect
    .poll(async () =>
      Number(await page.getByTestId('map-canvas').getAttribute('data-zoom')),
    )
    .toBeGreaterThan(zoomedOutZoom);

  // --- 7. Delete with cancel + confirm ------------------------------------
  await press(page.getByTestId('detail-back'), touch);
  await openDetail(page, 'Titik 1', touch);
  await press(page.getByTestId('detail-delete'), touch);
  const confirmDialog = page.getByTestId('confirm-dialog');
  await expect(confirmDialog).toBeVisible();
  await expect(confirmDialog).toContainText('Titik 1');
  await press(page.getByTestId('confirm-cancel'), touch);
  await expect(confirmDialog).toBeHidden();
  await expectStoredCount(page, 3);

  await press(page.getByTestId('detail-delete'), touch);
  await expect(confirmDialog).toBeVisible();
  await press(page.getByTestId('confirm-delete'), touch);
  await expect(confirmDialog).toBeHidden();
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expectStoredCount(page, 2);
  await expect(page.locator('.sp-pin')).toHaveCount(0);
  await expect(page.getByText('Titik 1', { exact: true })).toHaveCount(0);

  // --- 8. Deletion and rename persist after reload -------------------------
  await gotoApp(page);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expect(page.getByText('Rute Kampus', { exact: true })).toBeVisible();
  await expect(page.getByText('Area 1', { exact: true })).toBeVisible();
  await expect(page.getByText('Titik 1', { exact: true })).toHaveCount(0);
  await expectStoredCount(page, 2);
  expect(pageErrors).toEqual([]);
});

test('keterangan opsional setelah digitasi titik, garis, dan area', async ({
  page,
}, testInfo) => {
  const touch = isTouchProject(testInfo.project.name);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await gotoApp(page);

  // --- Point: isi nama dan keterangan di form setelah menandai peta --------
  await startDrawing(page, 'point', touch);
  await pressMapAt(page, 0.34, 0.44, touch);
  await openFinishForm(page, touch);
  const form = page.getByTestId('feature-form-dialog');
  await expect(page.getByTestId('feature-name-input')).toBeFocused();
  await expect(page.getByTestId('feature-description-input')).toHaveValue('');
  await page.getByTestId('feature-name-input').fill('Gerbang Timur');
  await page
    .getByTestId('feature-description-input')
    .fill('Pos satpam. Buka 24 jam.');
  await press(page.getByTestId('feature-form-submit'), touch);
  await expect(form).toBeHidden();
  await expect(page.getByTestId('detail-name')).toHaveText('Gerbang Timur');
  await expect(page.getByTestId('detail-description')).toHaveText(
    'Pos satpam. Buka 24 jam.',
  );
  let stored = await readStoredFeatures(page);
  expect(stored[0]).toMatchObject({
    type: 'point',
    name: 'Gerbang Timur',
    description: 'Pos satpam. Buka 24 jam.',
  });

  // --- Line: tutup form dulu, draft tetap utuh, lalu simpan dengan catatan -
  await press(page.getByTestId('detail-back'), touch);
  await startDrawing(page, 'polyline', touch);
  await pressMapAt(page, 0.26, 0.44, touch);
  await pressMapAt(page, 0.48, 0.34, touch);
  await openFinishForm(page, touch);
  await press(page.getByTestId('feature-form-cancel'), touch);
  await expect(form).toBeHidden();
  await expect(page.getByTestId('draw-progress')).toContainText(
    '2 titik · siap',
  );
  await finishDrawing(page, touch, {
    description: 'Jalur angkut sampah, hanya pagi hari.',
  });
  await expect(page.getByTestId('detail-name')).toHaveText('Garis 1');
  await expect(page.getByTestId('detail-description')).toHaveText(
    'Jalur angkut sampah, hanya pagi hari.',
  );
  stored = await readStoredFeatures(page);
  expect(stored.find((feature) => feature.type === 'polyline')).toMatchObject({
    name: 'Garis 1',
    description: 'Jalur angkut sampah, hanya pagi hari.',
  });

  // --- Area: keterangan benar-benar opsional --------------------------------
  await press(page.getByTestId('detail-back'), touch);
  await startDrawing(page, 'polygon', touch);
  await pressMapAt(page, 0.26, 0.38, touch);
  await pressMapAt(page, 0.52, 0.3, touch);
  await pressMapAt(page, 0.66, 0.48, touch);
  await finishDrawing(page, touch);
  await expect(page.getByTestId('detail-name')).toHaveText('Area 1');
  await expect(page.getByTestId('detail-add-note')).toBeVisible();
  await expect(page.getByTestId('detail-description')).toHaveCount(0);
  stored = await readStoredFeatures(page);
  const area = stored.find((feature) => feature.type === 'polygon');
  expect(area).toMatchObject({ name: 'Area 1', color: 'ocean' });
  expect(area).not.toHaveProperty('description');

  // --- Tambah keterangan dari halaman detail --------------------------------
  await press(page.getByTestId('detail-add-note'), touch);
  await expect(form).toBeVisible();
  const descriptionInput = page.getByTestId('feature-description-input');
  await expect(descriptionInput).toBeFocused();
  await descriptionInput.fill('Area resapan air.\nJangan ditimbun.');
  await press(page.getByTestId('feature-form-submit'), touch);
  await expect(form).toBeHidden();
  await expect(page.getByTestId('detail-description')).toHaveText(
    'Area resapan air.\nJangan ditimbun.',
  );
  await expect
    .poll(async () =>
      (await readStoredFeatures(page)).find(
        (feature) => feature.type === 'polygon',
      )?.description,
    )
    .toBe('Area resapan air.\nJangan ditimbun.');

  // --- Ubah lalu kosongkan keterangan lewat form yang sama ------------------
  await press(page.getByTestId('detail-edit-note'), touch);
  await expect(form).toBeVisible();
  await expect(descriptionInput).toBeFocused();
  await descriptionInput.fill('   ');
  await press(page.getByTestId('feature-form-submit'), touch);
  await expect(form).toBeHidden();
  await expect(page.getByTestId('detail-add-note')).toBeVisible();
  await expect(page.getByTestId('detail-description')).toHaveCount(0);
  await expect
    .poll(async () =>
      (await readStoredFeatures(page)).find(
        (feature) => feature.type === 'polygon',
      )?.description,
    )
    .toBeUndefined();

  // Isi lagi untuk memeriksa pratinjau di daftar dan persistensi.
  await press(page.getByTestId('detail-add-note'), touch);
  await descriptionInput.fill('Area resapan air.');
  await press(page.getByTestId('feature-form-submit'), touch);
  await expect(form).toBeHidden();

  // --- Daftar menampilkan cuplikan keterangan, dan bertahan setelah reload -
  await press(page.getByTestId('detail-back'), touch);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expect(
    page.getByText('Pos satpam. Buka 24 jam.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Jalur angkut sampah, hanya pagi hari.', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText('Area resapan air.', { exact: true }),
  ).toBeVisible();

  await gotoApp(page);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expect(page.getByText('Gerbang Timur', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Pos satpam. Buka 24 jam.', { exact: true }),
  ).toBeVisible();
  stored = await readStoredFeatures(page);
  expect(stored).toHaveLength(3);
  expect(pageErrors).toEqual([]);
});

test('map selection, fit, geolocation and seeded rendering', async ({
  page,
}, testInfo) => {
  const touch = isTouchProject(testInfo.project.name);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await seedLocalFeatures(page, DEMO_FEATURES);
  await gotoApp(page);

  await expect(page.locator('.sp-pin')).toHaveCount(2);
  await expect(page.locator('.sp-hit')).toHaveCount(3);

  // Pin activation selects the point without firing a background map click.
  const pinButton = page.getByRole('button', { name: 'Pilih objek: Titik 0 KM UGM' });
  await expect(pinButton).toBeVisible();
  await press(pinButton, touch);
  await expect(page.getByTestId('detail-name')).toHaveText('Titik 0 KM UGM');
  await expect(page.locator('.sp-pin[data-selected="true"]')).toHaveCount(1);

  // Back, then select the line through its wide hit path (still at zoom 14,
  // so the whole seeded dataset is in view).
  await press(page.getByTestId('detail-back'), touch);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await pressHitPath(page, 'ftr_demo_rute', touch);
  await expect(page.getByTestId('detail-name')).toHaveText('Rute Sepeda Kampus');
  await expect(page.getByTestId('feature-detail').getByText('Panjang')).toBeVisible();

  // Back, then select a polygon through its hit path.
  await press(page.getByTestId('detail-back'), touch);
  await pressHitPath(page, 'ftr_demo_parkir', touch);
  await expect(page.getByTestId('detail-name')).toHaveText('Area Parkir Timur');
  await expect(page.getByTestId('feature-detail').getByText('Luas', { exact: true })).toBeVisible();

  // Focus on a point flies to zoom 16.
  await press(page.getByTestId('detail-back'), touch);
  await press(
    page.getByRole('button', { name: 'Pilih objek: Titik 0 KM UGM' }),
    touch,
  );
  await expect(page.getByTestId('detail-name')).toHaveText('Titik 0 KM UGM');
  await press(page.getByTestId('detail-focus'), touch);
  await expect
    .poll(async () =>
      Number(await page.getByTestId('map-canvas').getAttribute('data-zoom')),
    )
    .toBe(16);

  // Fit-all control should be available when features exist and returns the
  // camera to a view containing the whole seeded dataset.
  await press(page.getByTestId('detail-back'), touch);
  await expect(page.getByTestId('map-fit-all')).toBeEnabled();
  await press(page.getByTestId('map-fit-all'), touch);
  await page.waitForTimeout(700);
  const fittedZoom = Number(
    await page.getByTestId('map-canvas').getAttribute('data-zoom'),
  );
  expect(fittedZoom).toBeGreaterThanOrEqual(13);
  expect(fittedZoom).toBeLessThanOrEqual(16);

  // Geolocation: the Playwright context is granted a mock Yogyakarta position.
  await press(page.getByTestId('map-locate'), touch);
  await expect(page.getByTestId('toast')).toContainText('Menampilkan lokasi Anda');
  await expect
    .poll(async () =>
      Number(await page.getByTestId('map-canvas').getAttribute('data-zoom')),
    )
    .toBe(16);

  expect(pageErrors).toEqual([]);
});

test('desktop keyboard shortcuts', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'laptop', 'keyboard-first desktop behavior');
  await gotoApp(page);

  // Escape cancels a pending line draft.
  await startDrawing(page, 'polyline', false);
  await pressMapAt(page, 0.3, 0.45, false);
  await pressMapAt(page, 0.5, 0.4, false);
  await expect(page.getByTestId('draw-progress')).toContainText('2 titik · siap');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('draw-finish')).toHaveCount(0);
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await expectStoredCount(page, 0);

  // Enter finishes a polygon.
  await startDrawing(page, 'polygon', false);
  await pressMapAt(page, 0.3, 0.4, false);
  await pressMapAt(page, 0.52, 0.32, false);
  await pressMapAt(page, 0.62, 0.52, false);
  await page.keyboard.press('Enter');
  const form = page.getByTestId('feature-form-dialog');
  await expect(form).toBeVisible();
  await expect(page.getByTestId('feature-name-input')).toHaveValue('Area 1');
  await page.getByTestId('feature-form-submit').click();
  await expect(form).toBeHidden();
  await expect(page.getByTestId('feature-detail')).toBeVisible();
  await expect(page.getByTestId('detail-name')).toHaveText('Area 1');
  await expectStoredCount(page, 1);

  // Ctrl/Cmd+Z removes the last draft vertex.
  await press(page.getByTestId('detail-back'), false);
  await startDrawing(page, 'polyline', false);
  await pressMapAt(page, 0.28, 0.42, false);
  await pressMapAt(page, 0.5, 0.34, false);
  await expect(page.getByTestId('draw-progress')).toContainText('2 titik · siap');
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('draw-progress')).toContainText('1 dari 2 titik');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('draw-finish')).toHaveCount(0);
});
