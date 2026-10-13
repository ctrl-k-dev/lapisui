import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
    // Review tests spawn oxlint; the integration test spawns the built server.
    testTimeout: 30_000,
  },
})
