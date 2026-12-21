import { defineConfig, devices } from '@playwright/test';

// A dedicated port avoids accidentally reusing a running dev server (which
// would inject the Expo fast-refresh badge into visual screenshots).
const PORT = Number(process.env.E2E_PORT ?? 8090);
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${PORT}`;
const touchUserAgent = devices['Pixel 7'].userAgent;

/**
 * Browser tests for the web-first PetaKerja workspace.
 *
 * Projects mirror the three target device classes:
 *  - mobile  : touch-first phone layout (bottom sheet)
 *  - tablet  : touch-first portrait tablet layout (bottom sheet)
 *  - laptop  : desktop layout (persistent sidebar + map)
 *
 * Run: npm run test:e2e
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  // The live Firebase test needs its own emulator-mode build/server; keep the
  // default suite self-contained. Running it explicitly with E2E_FIREBASE=1
  // re-enables this spec (see docs/FIREBASE.md §7 and README).
  testIgnore: process.env.E2E_FIREBASE === '1' ? [] : ['**/firebase.spec.ts'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 75_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  outputDir: 'test-results',
  use: {
    baseURL,
    channel: 'chrome',
    headless: true,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    permissions: ['geolocation'],
    geolocation: { latitude: -7.7828, longitude: 110.3671 },
  },
  webServer: process.env.E2E_NO_WEBSERVER
    ? undefined
    : {
        // Test the real production export, not the dev server: this catches
        // CSS/asset bundling regressions and avoids the dev-only refresh badge.
        command: `npm run build:web && npm run preview:web -- --port ${PORT}`,
        url: baseURL,
        reuseExistingServer: false,
        timeout: 420_000,
        stdout: 'ignore',
        stderr: 'pipe',
        env: {
          EXPO_NO_TELEMETRY: '1',
          BROWSER: 'none',
          // The regular browser suite is self-contained and exercises local
          // drafts. Do not let a developer's `.env` switch it to the live
          // Firebase database; pass any emulator env explicitly when needed.
          EXPO_NO_DOTENV: '1',
        },
      },
  projects: [
    {
      name: 'mobile',
      use: {
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        userAgent: touchUserAgent,
      },
    },
    {
      name: 'tablet',
      use: {
        viewport: { width: 820, height: 1180 },
        deviceScaleFactor: 1.5,
        isMobile: true,
        hasTouch: true,
        userAgent: touchUserAgent,
      },
    },
    {
      name: 'laptop',
      use: {
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
        isMobile: false,
        hasTouch: false,
      },
    },
  ],
});
