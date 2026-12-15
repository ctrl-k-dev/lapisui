import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  // No platform suffix on purpose: one set of baselines, rendered on Linux in
  // the Playwright container by CI (the source of truth). Font rendering
  // differs slightly across OSes, so local macOS runs may diff; see README "Testing".
  snapshotPathTemplate: "{testDir}/__screenshots__/{testFilePath}/{arg}{ext}",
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
      // Theming only: first paint, hydration and storage behave differently
      // enough across engines to be worth a second browser. CI runs it in its
      // own job (ci.yml "e2e-firefox").
      name: "firefox",
      testMatch: /theme\.spec\.ts$/,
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
    command: CI
      ? `pnpm build && pnpm exec vite preview --port ${PORT} --strictPort`
      : `pnpm exec vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !CI,
    timeout: 180_000,
  },
});
