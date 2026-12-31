import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;
// Set by scripts/visual.mjs, the only way to run the screenshot tests: fonts
// render differently per OS, so other browsers must not check or write baselines.
const VISUAL = !!process.env.VISUAL;
// Chromium in the Playwright Linux container, and a free port, so it never
// tests another checkout's dev server. Unset in CI, which runs in that image.
const VISUAL_BROWSER = process.env.VISUAL_BROWSER;
const PORT = Number(process.env.VISUAL_DOCS_PORT) || 4173;

export default defineConfig({
  testDir: "./e2e",
  // No platform suffix on purpose: one set of baselines, always rendered in the
  // Playwright Linux container (`pnpm test:visual`, see README "Testing").
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
  // Here and not on the command line, where `-g button` would replace them.
  grep: VISUAL ? /@visual/ : undefined,
  grepInvert: VISUAL ? undefined : /@visual/,
  fullyParallel: true,
  // ~3,000 tests: ~900 screenshots tagged @visual (desktop and 375, both themes),
  // then axe, contrast with hover/focus per control, and mobile audits.
  // Locally use most cores so the full run stays well under 15 minutes.
  workers: CI ? undefined : "75%",
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  outputDir: "test-results",
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.001,
      animations: "disabled",
      caret: "hide",
    },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // Loopback is this machine's, so the container's browser reaches the docs server.
    connectOptions: VISUAL_BROWSER ? { wsEndpoint: VISUAL_BROWSER, exposeNetwork: "<loopback>" } : undefined,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 1,
        reducedMotion: "reduce",
      },
    },
    {
      // Only what differs enough across engines to be worth a second browser:
      // theming (first paint, hydration, storage) and callouts (tab order,
      // positioning). CI runs it in its own job (ci.yml "e2e-firefox").
      name: "firefox",
      testMatch: /(theme|callout)\.spec\.ts$/,
      use: {
        ...devices["Desktop Firefox"],
        viewport: { width: 1280, height: 800 },
        // Escape hatch for a local Firefox build that won't start.
        launchOptions: process.env.PLAYWRIGHT_FIREFOX_PATH
          ? { executablePath: process.env.PLAYWRIGHT_FIREFOX_PATH }
          : {},
      },
    },
  ],
  webServer: {
    command: CI || VISUAL_BROWSER
      ? `pnpm build && pnpm exec vite preview --port ${PORT} --strictPort`
      : `pnpm exec vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI && !VISUAL_BROWSER,
    timeout: 180_000,
  },
});
