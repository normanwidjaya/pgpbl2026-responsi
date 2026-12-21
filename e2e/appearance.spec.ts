import { expect, test } from '@playwright/test';
import {
  DEMO_FEATURES,
  SCREENSHOT_DIR,
  gotoApp,
  isTouchProject,
  press,
  seedLocalFeatures,
} from './helpers';

/**
 * Light/dark theme and basemap switching.
 *
 * The theme is driven by `html[data-theme]` (CSS custom properties), and the
 * basemap swaps the Leaflet tile layer only. These tests run against the
 * production web export for every target form factor.
 */

test.describe('Tampilan peta: tema terang/gelap', () => {
  test.use({ colorScheme: 'light' });

  test('mode gelap dan terang bisa dipilih, langsung berlaku, dan tersimpan', async ({
    page,
  }, testInfo) => {
    const touch = isTouchProject(testInfo.project.name);
    await gotoApp(page);

    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    ).toBe('rgb(242, 239, 230)');

    // The dialog opens from the floating "Tampilan" control.
    await press(page.getByTestId('map-appearance-toggle'), touch);
    const dialog = page.getByTestId('map-appearance-dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('theme-option-light')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.getByTestId('theme-option-dark')).toHaveAttribute(
      'aria-checked',
      'false',
    );

    // Escape closes the dialog.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await press(page.getByTestId('map-appearance-toggle'), touch);
    await expect(dialog).toBeVisible();
    await press(page.getByTestId('theme-option-dark'), touch);

    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(
      await page.evaluate(() => localStorage.getItem('petakerja:theme:v1')),
    ).toBe('dark');
    await expect(page.getByTestId('theme-option-dark')).toHaveAttribute(
      'aria-checked',
      'true',
    );

    // Styles actually follow the switch — body, dialog and map all darken.
    const darkStyles = await page.evaluate(() => {
      const dialogEl = document.querySelector(
        '[data-testid="map-appearance-dialog"]',
      );
      const pane = document.querySelector('.leaflet-tile-pane');
      return {
        bodyBg: getComputedStyle(document.body).backgroundColor,
        bodyColor: getComputedStyle(document.body).color,
        dialogBg: dialogEl ? getComputedStyle(dialogEl).backgroundColor : null,
        paneFilter: pane ? getComputedStyle(pane).filter : null,
      };
    });
    expect(darkStyles.bodyBg).toBe('rgb(11, 18, 16)');
    expect(darkStyles.bodyColor).toBe('rgb(232, 239, 234)');
    expect(darkStyles.dialogBg).toBe('rgb(21, 30, 27)');
    expect(darkStyles.paneFilter).toContain('invert');

    // finish from the dialog footer (touch-friendly button)
    await press(page.getByTestId('map-appearance-done'), touch);
    await expect(dialog).toBeHidden();

    // Reload: the pre-paint boot script + ThemeProvider restore dark mode.
    await gotoApp(page);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    ).toBe('rgb(11, 18, 16)');

    // Switch back to light and confirm that choice also persists.
    await press(page.getByTestId('map-appearance-toggle'), touch);
    await press(page.getByTestId('theme-option-light'), touch);
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(
      await page.evaluate(() => localStorage.getItem('petakerja:theme:v1')),
    ).toBe('light');
    await press(page.getByTestId('map-appearance-done'), touch);
    await expect(dialog).toBeHidden();

    await gotoApp(page);
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(
      await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    ).toBe('rgb(242, 239, 230)');
  });

  test('tema awal mengikuti preferensi sistem dan dapat ditimpa pengguna', async ({
    page,
  }, testInfo) => {
    const touch = isTouchProject(testInfo.project.name);
    await page.emulateMedia({ colorScheme: 'dark' });
    await gotoApp(page);

    const html = page.locator('html');
    // Nothing saved yet: the OS/browser preference is used and NOT persisted.
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(
      await page.evaluate(() => localStorage.getItem('petakerja:theme:v1')),
    ).toBeNull();

    // A live system change is followed while no explicit choice exists.
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveAttribute('data-theme', 'dark');

    // An explicit choice wins and survives a system-preference change/reload.
    await press(page.getByTestId('map-appearance-toggle'), touch);
    await press(page.getByTestId('theme-option-light'), touch);
    await expect(html).toHaveAttribute('data-theme', 'light');
    await press(page.getByTestId('map-appearance-done'), touch);

    await gotoApp(page);
    await expect(html).toHaveAttribute('data-theme', 'light');
    expect(
      await page.evaluate(() => localStorage.getItem('petakerja:theme:v1')),
    ).toBe('light');
  });
});

test.describe('Tampilan peta: citra satelit', () => {
  test.use({ colorScheme: 'light' });

  test('beralih ke Esri World Imagery lalu kembali ke OpenStreetMap tanpa kehilangan objek/kamera', async ({
    page,
  }, testInfo) => {
    const touch = isTouchProject(testInfo.project.name);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await seedLocalFeatures(page, DEMO_FEATURES);
    await gotoApp(page);

    const map = page.getByTestId('map-canvas');
    await expect(map).toHaveAttribute('data-basemap', 'streets');
    await expect(page.locator('.leaflet-control-attribution')).toContainText(
      'OpenStreetMap',
    );

    const mapState = async () =>
      page.evaluate(() => {
        const tiles = [
          ...document.querySelectorAll<HTMLImageElement>('.leaflet-tile'),
        ];
        return {
          tiles: tiles.length,
          loaded: tiles.filter((tile) => tile.classList.contains('leaflet-tile-loaded'))
            .length,
          osm: tiles.filter((tile) => tile.src.includes('tile.openstreetmap.org'))
            .length,
          arcgis: tiles.filter((tile) => tile.src.includes('arcgisonline.com'))
            .length,
        };
      });

    expect(await mapState()).toMatchObject({ osm: expect.any(Number) });
    expect((await mapState()).osm).toBeGreaterThanOrEqual(3);
    expect((await mapState()).arcgis).toBe(0);

    // Move the camera away from the initial view so we can prove a basemap
    // switch never resets it.
    await press(page.getByTestId('map-zoom-in'), touch);
    await expect(map).toHaveAttribute('data-zoom', '15');
    await press(page.getByTestId('map-zoom-in'), touch);
    await expect(map).toHaveAttribute('data-zoom', '16');

    await press(page.getByTestId('map-appearance-toggle'), touch);
    const dialog = page.getByTestId('map-appearance-dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('basemap-option-streets')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await press(page.getByTestId('basemap-option-satellite'), touch);

    await expect(map).toHaveAttribute('data-basemap', 'satellite');
    await expect
      .poll(async () => (await mapState()).arcgis, {
        message: 'Esri World Imagery tiles should replace the OSM tiles',
        timeout: 30_000,
      })
      .toBeGreaterThanOrEqual(3);
    await expect
      .poll(async () => {
        const state = await mapState();
        return state.osm === 0 && state.loaded >= 3;
      })
      .toBe(true);
    await expect(page.locator('.leaflet-control-attribution')).toContainText(
      'Esri',
    );
    await expect(page.locator('.leaflet-control-attribution')).toContainText(
      'Vantor',
    );
    await expect(
      page.locator('.leaflet-control-attribution'),
    ).not.toContainText('OpenStreetMap contributors');
    await expect(
      page.getByTestId('basemap-option-satellite'),
    ).toHaveAttribute('aria-checked', 'true');
    expect(
      await page.evaluate(() => localStorage.getItem('petakerja:basemap:v1')),
    ).toBe('satellite');

    // Camera and user overlays survive the tile swap.
    await expect(map).toHaveAttribute('data-zoom', '16');
    await expect(page.locator('.pk-pin')).toHaveCount(2);
    await expect(page.locator('.pk-hit')).toHaveCount(3);
    await expect(map).toHaveAttribute('data-feature-count', '5');

    // Closing the dialog keeps the chosen basemap; reload restores it.
    await press(page.getByTestId('map-appearance-done'), touch);
    await expect(dialog).toBeHidden();
    await gotoApp(page);
    await expect(map).toHaveAttribute('data-basemap', 'satellite');
    await expect
      .poll(async () => (await mapState()).arcgis)
      .toBeGreaterThanOrEqual(3);
    expect((await mapState()).osm).toBe(0);
    await expect(page.locator('.leaflet-control-attribution')).toContainText(
      'Esri',
    );
    await expect(map).toHaveAttribute('data-feature-count', '5');

    // Back to the street map: OSM tiles return, with OSM attribution only.
    await press(page.getByTestId('map-appearance-toggle'), touch);
    await press(page.getByTestId('basemap-option-streets'), touch);
    await expect(map).toHaveAttribute('data-basemap', 'streets');
    await expect
      .poll(async () => (await mapState()).osm)
      .toBeGreaterThanOrEqual(3);
    await expect
      .poll(async () => (await mapState()).arcgis)
      .toBe(0);
    await expect(page.locator('.leaflet-control-attribution')).toContainText(
      'OpenStreetMap',
    );
    await expect(
      page.locator('.leaflet-control-attribution'),
    ).not.toContainText('Esri');
    expect(
      await page.evaluate(() => localStorage.getItem('petakerja:basemap:v1')),
    ).toBe('streets');
    expect(pageErrors).toEqual([]);
  });
});

test.describe('Tampilan peta: dokumentasi', () => {
  test('tangkapan layar mode gelap + citra satelit', async ({
    page,
  }, testInfo) => {
    const touch = isTouchProject(testInfo.project.name);
    await seedLocalFeatures(page, DEMO_FEATURES);
    await gotoApp(page);

    await press(page.getByTestId('map-appearance-toggle'), touch);
    await expect(page.getByTestId('map-appearance-dialog')).toBeVisible();
    await press(page.getByTestId('theme-option-dark'), touch);
    await press(page.getByTestId('basemap-option-satellite'), touch);
    await expect(page.getByTestId('map-canvas')).toHaveAttribute(
      'data-basemap',
      'satellite',
    );
    await press(page.getByTestId('map-appearance-done'), touch);

    // Wait for the satellite tiles to paint before taking the screenshot.
    await page.waitForFunction(
      () => {
        const tiles = [
          ...document.querySelectorAll<HTMLImageElement>('.leaflet-tile'),
        ];
        return (
          tiles.length >= 3 &&
          tiles.every((tile) => tile.src.includes('arcgisonline.com')) &&
          tiles.filter((tile) => tile.classList.contains('leaflet-tile-loaded'))
            .length >= 3
        );
      },
      undefined,
      { timeout: 30_000 },
    );
    await page.waitForTimeout(600);
    await page.screenshot({
      path: `${SCREENSHOT_DIR}/08-${testInfo.project.name}-mode-gelap-satelit.png`,
    });
  });
});
