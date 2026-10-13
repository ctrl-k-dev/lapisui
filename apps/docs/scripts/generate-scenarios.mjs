// Writes apps/docs/scenarios.json: every { slug, scenarioId } in the registry.
// Each entry maps to the chrome-free route /preview/:slug/:scenarioId.
// Runs before `dev` and `build`; tests can import the JSON without a TS toolchain.
import { writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { runnerImport } from "vite"

const root = fileURLToPath(new URL("..", import.meta.url))
const outFile = fileURLToPath(new URL("../scenarios.json", import.meta.url))

const { module } = await runnerImport("/src/registry/manifest.ts", {
  root,
  configFile: false,
  logLevel: "warn",
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
})

const manifest = module.scenarioManifest
const ids = new Set()
for (const { slug, scenarioId } of manifest) {
  const key = `${slug}/${scenarioId}`
  if (ids.has(key)) throw new Error(`Duplicate scenario id: ${key}`)
  ids.add(key)
}

await writeFile(outFile, JSON.stringify(manifest, null, 2) + "\n")
console.log(`scenarios.json: ${manifest.length} scenarios across ${new Set(manifest.map((m) => m.slug)).size} components`)
