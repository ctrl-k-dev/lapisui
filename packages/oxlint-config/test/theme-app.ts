import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const packages = fileURLToPath(new URL("../../", import.meta.url))

/**
 * The Lapis stylesheet chain as an app installs it: `@ctrl-k/lapis/globals.css`
 * imports `@ctrl-k/lapis-react/globals.css`, which imports `@ctrl-k/lapis-fonts`
 * and `@ctrl-k/lapis-tokens/css`. Real files are copied (not symlinked, so they
 * resolve inside `node_modules` like a published install). The tokens CSS is
 * built output, so a stub stands in for it; the `--color-*` theme lives in the
 * react stylesheet anyway.
 */
const LAPIS: { name: string; dir: string; files: string[] }[] = [
  { name: "lapis", dir: "lapis", files: ["src/globals.css"] },
  { name: "lapis-react", dir: "react", files: ["src/styles/globals.css"] },
  { name: "lapis-fonts", dir: "fonts", files: ["src/fonts.css"] },
  { name: "lapis-tokens", dir: "tokens", files: [] },
]

/**
 * Creates an app that imports Lapis's stylesheet and an unrelated package's
 * theme (`@acme/brand`) and declares a color token of its own
 * (`--color-promotion-on`), with `files` (path -> source) in it.
 */
export async function createThemeApp(files: Record<string, string>): Promise<{ dir: string; cleanup: () => Promise<void> }> {
  const dir = await mkdtemp(join(tmpdir(), "lapis-theme-app-"))
  const write = async (path: string, text: string) => {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  await write("package.json", JSON.stringify({ name: "theme-app", private: true }))
  await write(
    "src/app.css",
    '@import "tailwindcss";\n@import "@ctrl-k/lapis/globals.css";\n@import "@acme/brand/theme.css";\n\n@theme {\n  --color-promotion-on: oklch(0.62 0.19 35);\n}\n'
  )
  for (const pkg of LAPIS) {
    const target = join(dir, "node_modules", "@ctrl-k", pkg.name)
    for (const file of ["package.json", ...pkg.files]) {
      await mkdir(dirname(join(target, file)), { recursive: true })
      await cp(join(packages, pkg.dir, file), join(target, file))
    }
  }
  await write("node_modules/@ctrl-k/lapis-tokens/dist/css/tokens.css", ":root {\n  --primary: oklch(0.21 0 0);\n}\n")
  // An unrelated design-system package: its tokens must not count.
  await write("node_modules/@acme/brand/package.json", JSON.stringify({ name: "@acme/brand", exports: { "./theme.css": "./theme.css" } }))
  await write("node_modules/@acme/brand/theme.css", "@theme {\n  --color-brand: oklch(0.5 0.2 260);\n}\n")
  for (const [path, text] of Object.entries(files)) await write(path, text)
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}
