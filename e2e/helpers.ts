import { expect, type Locator, type Page } from '@playwright/test';
import type { MapFeature } from '../src/domain/feature';

export const STORAGE_KEY = 'petakerja:features:v1';
export const SCREENSHOT_DIR = 'docs/screenshots';

const at = (iso: string) => Date.parse(iso);

/**
 * Realistic demo data around UGM, Yogyakarta, used only for visual screenshots
 * and selected read-only tests. Functional create/edit/delete tests start
 * from an empty browser storage.
 */
export const DEMO_FEATURES: MapFeature[] = [
  {
    id: 'ftr_demo_km',
    type: 'point',
    name: 'Titik 0 KM UGM',
    description: 'Titik awal pengukuran jarak, tepat di seberang Balairung.',
    color: 'clay',
    coordinate: { latitude: -7.7713, longitude: 110.3778 },
    createdAt: at('2026-12-21T07:40:00+07:00'),
    updatedAt: at('2026-12-21T07:42:00+07:00'),
  },
  {
    id: 'ftr_demo_rute',
    type: 'polyline',
    name: 'Rute Sepeda Kampus',
    description:
      'Lewat gerbang timur. Sempat macet di dekat perpustakaan sekitar pukul 07.30.',
    color: 'forest',
    coordinates: [
      { latitude: -7.7688, longitude: 110.3718 },
      { latitude: -7.7706, longitude: 110.3742 },
      { latitude: -7.7698, longitude: 110.3772 },
      { latitude: -7.7724, longitude: 110.3788 },
      { latitude: -7.7744, longitude: 110.3764 },
      { latitude: -7.777, longitude: 110.3792 },
    ],
    createdAt: at('2026-12-21T07:35:00+07:00'),
    updatedAt: at('2026-12-21T07:38:00+07:00'),
  },
  {
    id: 'ftr_demo_parkir',
    type: 'polygon',
    name: 'Area Parkir Timur',
    description: 'Parkir motor mahasiswa. Muat sekitar 40 kendaraan, atap terpal.',
    color: 'ocean',
    coordinates: [
      { latitude: -7.7756, longitude: 110.3824 },
      { latitude: -7.7747, longitude: 110.3864 },
      { latitude: -7.7778, longitude: 110.3871 },
      { latitude: -7.7795, longitude: 110.384 },
      { latitude: -7.7782, longitude: 110.3818 },
    ],
    createdAt: at('2026-12-21T07:28:00+07:00'),
    updatedAt: at('2026-12-21T07:31:00+07:00'),
  },
  {
    id: 'ftr_demo_pantau',
    type: 'point',
    name: 'Pos Pantau Utara',
    description: 'Pos jaga sukarela. Buka malam hari saja.',
    color: 'amber',
    coordinate: { latitude: -7.7624, longitude: 110.382 },
    createdAt: at('2026-12-21T07:20:00+07:00'),
    updatedAt: at('2026-12-21T07:22:00+07:00'),
  },
  {
    id: 'ftr_demo_konservasi',
    type: 'polygon',
    name: 'Zona Konservasi',
    description: 'Larangan bangun di sekitar sumur resapan. Batas mengikuti pagar batu.',
    color: 'plum',
    coordinates: [
      { latitude: -7.7646, longitude: 110.3698 },
      { latitude: -7.7638, longitude: 110.375 },
      { latitude: -7.7672, longitude: 110.3758 },
      { latitude: -7.7686, longitude: 110.3718 },
      { latitude: -7.767, longitude: 110.3694 },
    ],
    createdAt: at('2026-12-21T07:08:00+07:00'),
    updatedAt: at('2026-12-21T07:10:00+07:00'),
  },
];

export function isTouchProject(projectName: string): boolean {
  return projectName === 'mobile' || projectName === 'tablet';
}

/** Activates a control with a real tap on touch projects, or a mouse click on laptop. */
export async function press(locator: Locator, touch: boolean): Promise<void> {
  if (touch) {
    await locator.tap();
  } else {
    await locator.click();
  }
}

/** Seeds local drafts before the app boots. Each visual test gets a fresh context. */
export async function seedLocalFeatures(
  page: Page,
  features: MapFeature[] = DEMO_FEATURES,
): Promise<void> {
  await page.addInitScript(
    ({ key, data }) => {
      window.localStorage.setItem(key, JSON.stringify(data));
    },
    { key: STORAGE_KEY, data: features },
  );
}

export async function readStoredFeatures(page: Page): Promise<MapFeature[]> {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as MapFeature[]) : [];
  }, STORAGE_KEY);
}

export async function expectStoredCount(
  page: Page,
  count: number,
): Promise<void> {
  await expect
    .poll(
      async () => {
        const features = await readStoredFeatures(page);
        return features.length;
      },
      { message: `localStorage should contain ${count} features` },
    )
    .toBe(count);
}

/** Opens the app and waits for the map, fonts, tiles and initial repository load. */
export async function gotoApp(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('map-canvas')).toBeVisible({ timeout: 30_000 });

  // Wait for the initial local snapshot so the empty/list state is rendered.
  await expect(
    page.getByTestId('empty-state').or(page.getByTestId('feature-list')),
  ).toBeVisible({ timeout: 20_000 });
  await expect(
    page.getByTestId('storage-badge').or(page.getByTestId('storage-card')),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  // Wait for actual map tiles, not just an empty Leaflet container.
  await page.waitForFunction(
    () => document.querySelectorAll('.leaflet-tile-loaded').length >= 3,
    undefined,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(350);
}

/**
 * Taps/clicks the real Leaflet surface at a fraction of the visible map canvas.
 * The fractions used by tests stay clear of floating chrome (top bar, map
 * controls, desktop chip, draw dock).
 */
export async function pressMapAt(
  page: Page,
  fractionX: number,
  fractionY: number,
  touch: boolean,
): Promise<void> {
  const canvas = page.getByTestId('map-canvas');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Map canvas is not visible');

  const x = box.x + box.width * fractionX;
  const y = box.y + box.height * fractionY;

  if (touch) {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.click(x, y);
  }
  // Give Leaflet a moment to dispatch its click handler and React to repaint.
  await page.waitForTimeout(180);
}

export async function startDrawing(
  page: Page,
  type: 'point' | 'polyline' | 'polygon',
  touch: boolean,
): Promise<void> {
  const button = page.getByTestId(`create-${type}`);
  await expect(button).toBeEnabled();
  if (touch) {
    await button.tap();
  } else {
    await button.click();
  }
  await expect(page.getByTestId('draw-finish')).toBeVisible();
  await page.waitForTimeout(350);
}

/**
 * Taps/clicks an actual point on a saved vector's wide hit path. Using the SVG
 * geometry avoids Playwright clicking the bounding-box centre of an L-shaped
 * line, which may not lie on the stroke at all.
 */
export async function pressHitPath(
  page: Page,
  featureId: string,
  touch: boolean,
): Promise<void> {
  const point = await page.evaluate((id) => {
    const element = document.querySelector(
      `.pk-hit[data-feature-id="${CSS.escape(id)}"]`,
    );
    if (!element || !(element instanceof SVGGeometryElement)) return null;
    const length = element.getTotalLength();
    if (!Number.isFinite(length) || length <= 0) return null;
    const matrix = element.getScreenCTM();
    if (!matrix) return null;

    // Try several points along the path and pick one that is actually the
    // topmost element there (not hidden under a pin or floating chrome).
    for (const fraction of [0.18, 0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9]) {
      const local = element.getPointAtLength(length * fraction);
      const x = local.x * matrix.a + local.y * matrix.c + matrix.e;
      const y = local.x * matrix.b + local.y * matrix.d + matrix.f;
      if (document.elementFromPoint(x, y) === element) {
        return { x, y };
      }
    }
    return null;
  }, featureId);

  if (!point) throw new Error(`Could not resolve hit path for ${featureId}`);
  if (touch) {
    await page.touchscreen.tap(point.x, point.y);
  } else {
    await page.mouse.click(point.x, point.y);
  }
  await page.waitForTimeout(280);
}

/**
 * Clicks/taps a visible point on a case-study polygon boundary. The map
 * resolves the nearest polygon in screen space (so tiny fragments are pickable
 * even at the overview zoom); this helper only has to land on the map surface.
 */
export async function pressCasePolygon(
  page: Page,
  polygonId: string,
  touch: boolean,
): Promise<void> {
  const point = await page.evaluate((id) => {
    const element = document.querySelector(
      `.pk-case-polygon[data-case-polygon="${CSS.escape(id)}"]`,
    );
    if (!element || !(element instanceof SVGGeometryElement)) return null;
    const length = element.getTotalLength();
    const matrix = element.getScreenCTM();
    if (!Number.isFinite(length) || length <= 0 || !matrix) return null;

    for (const fraction of [0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
      const local = element.getPointAtLength(length * fraction);
      const x = local.x * matrix.a + local.y * matrix.c + matrix.e;
      const y = local.x * matrix.b + local.y * matrix.d + matrix.f;
      const hit = document.elementFromPoint(x, y);
      if (hit && hit.closest('[data-testid="map-canvas"]')) {
        return { x, y };
      }
    }
    return null;
  }, polygonId);

  if (!point) {
    throw new Error(`Could not resolve case-study polygon point for ${polygonId}`);
  }
  if (touch) {
    await page.touchscreen.tap(point.x, point.y);
  } else {
    await page.mouse.click(point.x, point.y);
  }
  await page.waitForTimeout(320);
}

/**
 * Presses "Simpan …" in the draw dock. Nothing is persisted yet: the name +
 * keterangan form opens first and has to be submitted (or cancelled).
 */
export async function openFinishForm(page: Page, touch: boolean): Promise<void> {
  const button = page.getByTestId('draw-finish');
  await expect(button).toBeEnabled();
  if (touch) {
    await button.tap();
  } else {
    await button.click();
  }
  await expect(page.getByTestId('feature-form-dialog')).toBeVisible({
    timeout: 15_000,
  });
  await page.waitForTimeout(200);
}

/** Confirms the name + keterangan form and waits for the object detail. */
export async function submitFeatureForm(
  page: Page,
  touch: boolean,
): Promise<void> {
  await press(page.getByTestId('feature-form-submit'), touch);
  await expect(page.getByTestId('feature-form-dialog')).toBeHidden({
    timeout: 15_000,
  });
  await expect(page.getByTestId('feature-detail')).toBeVisible({
    timeout: 15_000,
  });
  await page.waitForTimeout(350);
}

export interface FinishDrawingOptions {
  /** Replace the prefilled default name before submitting. */
  name?: string;
  /** Fill the optional keterangan field before submitting. */
  description?: string;
}

export async function finishDrawing(
  page: Page,
  touch: boolean,
  options: FinishDrawingOptions = {},
): Promise<void> {
  await openFinishForm(page, touch);
  if (options.name !== undefined) {
    await page.getByTestId('feature-name-input').fill(options.name);
  }
  if (options.description !== undefined) {
    await page
      .getByTestId('feature-description-input')
      .fill(options.description);
  }
  await submitFeatureForm(page, touch);
}

export async function openDetail(
  page: Page,
  name: string,
  touch: boolean,
): Promise<void> {
  const row = page.getByRole('button', { name: `Buka detail ${name}` });
  await expect(row).toBeVisible();
  if (touch) {
    await row.tap();
  } else {
    await row.click();
  }
  await expect(page.getByTestId('feature-detail')).toBeVisible();
  await page.waitForTimeout(300);
}
