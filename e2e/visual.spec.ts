import { expect, test } from '@playwright/test';
import {
  DEMO_FEATURES,
  SCREENSHOT_DIR,
  gotoApp,
  isTouchProject,
  openDetail,
  press,
  pressMapAt,
  seedLocalFeatures,
  startDrawing,
} from './helpers';

/**
 * Captures deterministic device screenshots used by the README. These tests
 * also act as a visual smoke check that seeded local drafts render on the map
 * and in the responsive panel for every target form factor.
 */
test.describe('Visual previews', () => {
  test('seeded workspace at this form factor', async ({ page }, testInfo) => {
    await seedLocalFeatures(page, DEMO_FEATURES);
    await gotoApp(page);

    await expect(page.getByTestId('feature-list')).toBeVisible();
    await expect(page.locator('.pk-pin')).toHaveCount(2);
    await expect(page.locator('.pk-hit')).toHaveCount(3);
    await page.waitForTimeout(800);

    const name = testInfo.project.name;
    const touch = isTouchProject(name);

    // PWA / mobile web metadata should be present in the production export.
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/manifest.webmanifest',
    );
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    const manifestResponse = await page.request.get('/manifest.webmanifest');
    expect(manifestResponse.ok()).toBeTruthy();
    const manifest = (await manifestResponse.json()) as {
      name: string;
      display: string;
      icons: Array<{ src: string; type: string }>;
    };
    expect(manifest.name).toBe('Spatiora Ruang Kerja Pemetaan');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    const iconResponse = await page.request.get(manifest.icons[0].src);
    expect(iconResponse.ok()).toBeTruthy();
    expect(iconResponse.headers()['content-type']).toContain('image/png');

    // Layout contract for each device class.
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      map: document
        .querySelector('[data-testid="map-canvas"]')
        ?.getBoundingClientRect()
        .toJSON(),
      sheet: document
        .querySelector('[data-testid="bottom-sheet"]')
        ?.getBoundingClientRect()
        .toJSON(),
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

    if (name === 'laptop') {
      await expect(page.getByTestId('sidebar')).toBeVisible();
      await expect(page.getByTestId('workspace-chip')).toBeVisible();
      await expect(page.getByTestId('topbar-brand')).toHaveCount(0);
      await expect(page.getByTestId('bottom-sheet')).toHaveCount(0);
      expect(metrics.map?.width ?? 0).toBeGreaterThan(900);
    } else {
      await expect(page.getByTestId('topbar-brand')).toBeVisible();
      await expect(page.getByTestId('bottom-sheet')).toBeVisible();
      await expect(page.getByTestId('sidebar')).toHaveCount(0);
      await expect(page.getByTestId('workspace-chip')).toHaveCount(0);
      expect(metrics.map?.height ?? 0).toBeGreaterThan(220);
      if (name === 'tablet') {
        await expect(page.getByTestId('topbar-brand')).toContainText(
          'Peta Yogyakarta',
        );
      } else {
        await expect(page.getByTestId('topbar-brand')).not.toContainText(
          'Peta Yogyakarta',
        );
      }
    }

    await page.screenshot({
      path: `${SCREENSHOT_DIR}/01-${name}-workspace.png`,
    });

    // --- Detail view --------------------------------------------------------
    await openDetail(page, 'Area Parkir Timur', touch);
    await expect(page.getByTestId('detail-name')).toHaveText('Area Parkir Timur');
    await expect(
      page.getByTestId('feature-detail').getByText('Luas', { exact: true }),
    ).toBeVisible();
    await page.waitForTimeout(450);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/02-${name}-detail.png`,
    });
    await press(page.getByTestId('detail-back'), touch);
    await expect(page.getByTestId('feature-list')).toBeVisible();

    // --- Firebase connection status -----------------------------------------
    const storageTrigger = page
      .getByTestId('storage-badge')
      .or(page.getByTestId('storage-card'));
    await press(storageTrigger, touch);
    await expect(page.getByTestId('guide-dialog')).toBeVisible();
    await expect(page.getByTestId('guide-dialog')).toContainText(
      'Belum terhubung ke Firebase',
    );
    await expect(page.getByTestId('guide-dialog')).not.toContainText(
      'EXPO_PUBLIC_FIREBASE_DATABASE_URL',
    );
    await page.waitForTimeout(450);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/04-${name}-guide.png`,
    });
    await press(page.getByTestId('guide-close'), touch);
    await expect(page.getByTestId('guide-dialog')).toBeHidden();

    // --- Drawing state (polygon draft) --------------------------------------
    await startDrawing(page, 'polygon', touch);
    await pressMapAt(page, 0.3, 0.4, touch);
    await pressMapAt(page, 0.56, 0.31, touch);
    await pressMapAt(page, 0.66, 0.52, touch);
    await expect(page.getByTestId('draw-progress')).toContainText('3 titik · siap');
    await expect(
      page.locator('.pk-draft-handle:not(.pk-draft-handle--ghost)'),
    ).toHaveCount(3);
    if (!touch) {
      // Desktop-only hover preview: move the mouse to complete the dashed
      // closing edge for a more informative drawing screenshot.
      const box = await page.getByTestId('map-canvas').boundingBox();
      if (box) {
        await page.mouse.move(
          box.x + box.width * 0.5,
          box.y + box.height * 0.62,
        );
      }
    }
    await page.waitForTimeout(450);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/03-${name}-drawing.png`,
    });

    // --- Name + keterangan form --------------------------------------------
    await press(page.getByTestId('draw-finish'), touch);
    await expect(page.getByTestId('feature-form-dialog')).toBeVisible();
    await page
      .getByTestId('feature-description-input')
      .fill('Calon lokasi sumur resapan. Masih perlu dicek dengan warga.');
    await page.waitForTimeout(350);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/05-${name}-keterangan.png`,
    });
    await press(page.getByTestId('feature-form-cancel'), touch);
    await expect(page.getByTestId('feature-form-dialog')).toBeHidden();

    // Cancel so no draft is accidentally saved and the store ends clean.
    await press(page.getByTestId('draw-cancel'), touch);
    await page.waitForTimeout(300);
    await expect(page.getByTestId('feature-list')).toBeVisible();
  });
});
