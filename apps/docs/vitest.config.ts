import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config.ts";

// Unit tests for pure docs modules (share links, the playground linker).
// Browser behaviour is covered by Playwright in e2e/.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ["src/**/*.test.{ts,tsx}"],
      environment: "node",
    },
  }),
);
