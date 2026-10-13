import { builtinModules } from "node:module"
import { defineConfig } from "vite"

import pkg from "./package.json" with { type: "json" }

// Node library build: one ESM file per entry (dist/index.js, dist/cli.js) plus
// shared chunks, all in dist/ so `../data/index.json` resolves from each.
// Every dependency and Node built-in stays external.
const deps = Object.keys(pkg.dependencies)
const isExternal = (id: string) =>
  id.startsWith("node:") ||
  builtinModules.includes(id) ||
  deps.some((dep) => id === dep || id.startsWith(`${dep}/`))

export default defineConfig({
  build: {
    target: "node22",
    lib: { entry: { index: "src/index.ts", cli: "src/cli.ts" }, formats: ["es"] },
    minify: false,
    sourcemap: true,
    rolldownOptions: {
      external: isExternal,
      output: { entryFileNames: "[name].js", chunkFileNames: "shared-[hash].js" },
    },
  },
})
