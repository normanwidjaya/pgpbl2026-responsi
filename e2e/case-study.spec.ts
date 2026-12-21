import { expect, test } from '@playwright/test';
import {
  DEMO_FEATURES,
  SCREENSHOT_DIR,
  gotoApp,
  isTouchProject,
  press,
  pressCasePolygon,
  readStoredFeatures,
  seedLocalFeatures,
} from './helpers';

const CASE_STUDY_URL = '/?kasus=banjir-sukoharjo-2023';

test('contoh kasus Banjir Sukoharjo: lapisan, detail, deep link, dan data pengguna tetap aman', async ({
  page,
}, testInfo) => {
  const touch = isTouchProject(testInfo.project.name);
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await seedLocalFeatures(page, DEMO_FEATURES);
  await gotoApp(page);
  const storedBefore = await readStoredFeatures(page);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expect(page.getByTestId('workspace-tabs')).toBeVisible();
  await expect(page.getByTestId('map-canvas')).toHaveAttribute(
    'data-case-polygon-count',
    '0',
  );

  // --- Open the optional case study ---------------------------------------
  await press(page.getByTestId('workspace-tab-case'), touch);
  await expect(page.getByTestId('case-study-panel')).toBeVisible();
  const map = page.getByTestId('map-canvas');
  await expect(map).toHaveAttribute('data-case-polygon-count', '447');
  await expect(map).toHaveAttribute('data-case-layer-count', '1');
  await expect(map).toHaveAttribute('data-case-visible-layers', 'genangan');
  await expect(page.locator('.pk-case-polygon--genangan')).toHaveCount(447);
  await expect(page.locator('.pk-case-polygon--pertanian')).toHaveCount(0);
  await expect(page.locator('.pk-case-polygon--permukiman')).toHaveCount(0);
  await expect(page).toHaveURL(CASE_STUDY_URL);

  // Headline figures are computed from the generated shapefile dataset.
  await expect(page.getByTestId('case-stat-genangan')).toContainText(
    '436,23 ha',
  );
  await expect(page.getByTestId('case-stat-pertanian')).toContainText(
    '430,84 ha',
  );
  await expect(page.getByTestId('case-stat-permukiman')).toContainText(
    '3,23 ha',
  );
  await expect(page.getByTestId('case-stat-penduduk')).toContainText(
    '427 jiwa',
  );
  await expect(page.getByTestId('case-study-panel')).toContainText(
    '1 dari 3 aktif',
  );
  await expect(page.getByTestId('case-study-panel')).toContainText(
    'bukan data resmi atau peringatan dini',
  );
  await expect(page.getByTestId('case-layer-toggle-genangan')).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByTestId('case-layer-toggle-pertanian')).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.waitForTimeout(900);
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/06-${testInfo.project.name}-contoh-kasus.png`,
  });

  // --- Layer switch preserves holes and adds/removes the right polygons ----
  await page.getByTestId('case-layer-toggle-pertanian').scrollIntoViewIfNeeded();
  await press(page.getByTestId('case-layer-toggle-pertanian'), touch);
  await expect(map).toHaveAttribute('data-case-polygon-count', '855');
  await expect(map).toHaveAttribute('data-case-layer-count', '2');
  await expect(map).toHaveAttribute(
    'data-case-visible-layers',
    'genangan|pertanian',
  );
  await expect(page.locator('.pk-case-polygon--pertanian')).toHaveCount(408);
  await expect(page.getByTestId('case-layer-toggle-pertanian')).toHaveAttribute(
    'aria-checked',
    'true',
  );

  await page.getByTestId('case-layer-toggle-permukiman').scrollIntoViewIfNeeded();
  await press(page.getByTestId('case-layer-toggle-permukiman'), touch);
  await expect(map).toHaveAttribute('data-case-polygon-count', '918');
  await expect(map).toHaveAttribute('data-case-layer-count', '3');
  await expect(page.locator('.pk-case-polygon--permukiman')).toHaveCount(63);

  // Return to the flood-only view so every hit target belongs to genangan.
  await press(page.getByTestId('case-layer-toggle-pertanian'), touch);
  await expect(map).toHaveAttribute('data-case-polygon-count', '510');
  await press(page.getByTestId('case-layer-toggle-permukiman'), touch);
  await expect(map).toHaveAttribute('data-case-polygon-count', '447');
  await expect(map).toHaveAttribute('data-case-visible-layers', 'genangan');

  // --- Tap a flood polygon: read-only detail + highlight + focus ------------
  await pressCasePolygon(page, 'genangan-230', touch);
  const detail = page.getByTestId('case-polygon-detail');
  await expect(detail).toBeVisible();
  await expect(page.getByTestId('case-detail-name')).toHaveText(
    'Genangan #230',
  );
  await expect(detail).toContainText('Poligon 230 dari 447');
  await expect(detail).toContainText('2,99 ha');
  await expect(detail).toContainText('0 jiwa');
  await expect(detail).toContainText('297');
  await expect(detail).toContainText('baca-saja');
  await expect(map).toHaveAttribute(
    'data-case-selected',
    'genangan:genangan-230',
  );
  await expect(page.locator('.pk-case-polygon--selected')).toHaveCount(1);
  await expect(
    page.locator(
      '.pk-case-polygon--selected[data-case-polygon="genangan-230"]',
    ),
  ).toHaveCount(1);

  const zoomBefore = Number(await map.getAttribute('data-zoom'));
  await page.getByTestId('case-detail-focus').scrollIntoViewIfNeeded();
  await press(page.getByTestId('case-detail-focus'), touch);
  await expect
    .poll(async () => Number(await map.getAttribute('data-zoom')))
    .toBeGreaterThan(zoomBefore);
  // Let the focus flight finish and the new zoom level's tiles paint.
  await page.waitForTimeout(1800);
  await page.screenshot({
    path: `${SCREENSHOT_DIR}/07-${testInfo.project.name}-detail-kasus.png`,
  });

  await press(page.getByTestId('case-detail-back'), touch);
  await expect(page.getByTestId('case-study-panel')).toBeVisible();
  await expect(map).toHaveAttribute('data-case-selected', '');
  await expect(page.locator('.pk-case-polygon--selected')).toHaveCount(0);

  // --- Back to "Objek saya": demo layers disappear, drafts are untouched ----
  await page.getByTestId('workspace-tab-mine').scrollIntoViewIfNeeded();
  await press(page.getByTestId('workspace-tab-mine'), touch);
  await expect(page.getByTestId('feature-list')).toBeVisible();
  await expect(map).toHaveAttribute('data-case-polygon-count', '0');
  await expect(page.locator('.pk-case-polygon')).toHaveCount(0);
  await expect(page).not.toHaveURL(/kasus=/);
  expect(await readStoredFeatures(page)).toEqual(storedBefore);

  // --- Deep link opens the case directly (and survives reload) --------------
  await page.goto(CASE_STUDY_URL);
  await expect(page.getByTestId('case-study-panel')).toBeVisible({
    timeout: 30_000,
  });
  await expect(map).toHaveAttribute('data-case-polygon-count', '447', {
    timeout: 15_000,
  });
  await expect(map).toHaveAttribute('data-case-layer-count', '1');
  await expect(page.getByTestId('workspace-tab-case')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.reload();
  await expect(page.getByTestId('case-study-panel')).toBeVisible({
    timeout: 30_000,
  });
  await expect(map).toHaveAttribute('data-case-polygon-count', '447', {
    timeout: 15_000,
  });
  expect(await readStoredFeatures(page)).toEqual(storedBefore);
  expect(pageErrors).toEqual([]);
});
