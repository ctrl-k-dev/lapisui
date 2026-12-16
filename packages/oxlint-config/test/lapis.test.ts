import { execFile } from "node:child_process"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import { describe, expect, it } from "vitest"

import { createThemeApp } from "./theme-app"

const run = promisify(execFile)
const oxlint = fileURLToPath(new URL("../node_modules/.bin/oxlint", import.meta.url))
const cwd = fileURLToPath(new URL("./fixtures", import.meta.url))
const preset = fileURLToPath(new URL("../index.json", import.meta.url))
const configs = (name: string) => fileURLToPath(new URL(`./configs/${name}.json`, import.meta.url))

interface Diagnostic {
  code: string
  message: string
  severity: "error" | "warning"
}

/** Lint fixture files with oxlint and return its JSON diagnostics. */
async function lint(files: string[], config = preset, dir = cwd): Promise<Diagnostic[]> {
  const args = ["--config", config, "--format", "json", ...files]
  let stdout: string
  try {
    ;({ stdout } = await run(oxlint, args, { cwd: dir }))
  } catch (error) {
    // oxlint exits with 1 when it reports errors; the JSON is still on stdout.
    stdout = (error as { stdout?: string }).stdout ?? ""
    if (!stdout) throw error
  }
  return (JSON.parse(stdout) as { diagnostics: Diagnostic[] }).diagnostics
}

const codes = (diagnostics: Diagnostic[]) => new Set(diagnostics.map((d) => d.code))

describe("@ctrl-k/lapis-oxlint-config", () => {
  it("reports Lapis and @shadcn/lint violations", async () => {
    const diagnostics = await lint(["fail.tsx"])
    const found = codes(diagnostics)
    for (const code of [
      "eslint(no-restricted-imports)",
      "lapis(no-as-child)",
      "lapis(no-space-utilities)",
      "lapis(no-dark-colors)",
      "shadcn(no-raw-colors)",
      "shadcn(no-arbitrary-values)",
      "shadcn(no-inline-styles)",
      "shadcn(no-restyle)",
    ]) {
      expect(found, code).toContain(code)
    }
    const messages = diagnostics.map((d) => d.message)
    expect(messages.some((m) => m.includes("space-x-*"))).toBe(true)
    expect(messages.some((m) => m.includes("`render` prop"))).toBe(true)
    expect(messages.some((m) => m.includes("manual `dark:` color"))).toBe(true)
  })

  it("checks class strings inside class helpers", async () => {
    const diagnostics = await lint(["fail-helpers.tsx"])
    expect(diagnostics.map((d) => d.code).sort()).toEqual(["lapis(no-dark-colors)", "lapis(no-space-utilities)"])
  })

  it("accepts code that follows the conventions", async () => {
    expect(await lint(["pass.tsx"])).toEqual([])
  })

  it("keeps color and typography owned by the component under the layout contracts", async () => {
    const diagnostics = await lint(["fail.tsx"])
    const restyle = diagnostics.filter((d) => d.code === "shadcn(no-restyle)").map((d) => d.message)
    expect(restyle.some((m) => m.includes("<Empty> owns its color"))).toBe(true)
    expect(restyle.some((m) => m.includes("<FieldLabel> owns its typography"))).toBe(true)
  })

  it("lets component directories tune tokens per theme", async () => {
    expect(await lint(["components/field.tsx"])).not.toEqual([])
    expect(await lint(["components/field.tsx"], configs("component-dirs"))).toEqual([])
  })

  it("can downgrade the design-system rules to warnings", async () => {
    const diagnostics = await lint(["fail.tsx"], configs("warn"))
    expect(diagnostics.length).toBeGreaterThan(0)
    expect(diagnostics.filter((d) => d.severity === "error")).toEqual([])
  })

  describe("in an app that declares its own color tokens", () => {
    const page = `export function Page() {
  return (
    <div className="bg-primary text-muted-foreground">
      <p className="text-destructive">Error</p>
      <p className="bg-promotion-on text-primary-foreground">Promo</p>
      <p className="bg-brand">Brand</p>
      <p className="bg-teal-500">Raw</p>
    </div>
  )
}
`
    const rawColors = (diagnostics: Diagnostic[]) =>
      diagnostics.filter((d) => d.code === "shadcn(no-raw-colors)").map((d) => d.message.match(/^"([^"]+)"/)?.[1])

    it("counts the Lapis theme next to the app's own tokens", async () => {
      const app = await createThemeApp({ "src/page.tsx": page })
      try {
        // Lapis tokens (bg-primary, ...) and the app token are declared; @acme/brand is not a theme import.
        expect(rawColors(await lint(["src/page.tsx"], preset, app.dir))).toEqual(["bg-brand", "bg-teal-500"])
      } finally {
        await app.cleanup()
      }
    })

    it("needs the settings repeated in a config that extends the preset", async () => {
      const settings = (JSON.parse(readFileSync(preset, "utf8")) as { settings: unknown }).settings
      const app = await createThemeApp({
        "src/page.tsx": page,
        "inherit.json": JSON.stringify({ extends: [preset] }),
        "repeat.json": JSON.stringify({ extends: [preset], settings }),
      })
      try {
        // Oxlint does not inherit `settings` through `extends` (1.87 to 1.97), so Lapis tokens count as undeclared.
        expect(rawColors(await lint(["src/page.tsx"], `${app.dir}/inherit.json`, app.dir))).toContain("bg-primary")
        expect(rawColors(await lint(["src/page.tsx"], `${app.dir}/repeat.json`, app.dir))).toEqual(["bg-brand", "bg-teal-500"])
      } finally {
        await app.cleanup()
      }
    })

    it("accepts categorical tones: the tone prop, data-tone and the tone utilities on plain elements", async () => {
      const toned = `import { Badge, Meter, ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis"

export function Releases({ picked, setPicked }) {
  return (
    <div>
      <ToggleGroup aria-label="Releases" value={picked} onValueChange={setPicked}>
        <ToggleGroupItem value="r42" tone={4} variant="outline">R42</ToggleGroupItem>
      </ToggleGroup>
      <td data-tone="1" className="rounded-md border-2 border-tone bg-tone/5">
        <Badge tone={1}>R41</Badge>
        <span className="bg-tone text-tone-foreground ring-3 ring-tone/50">R41</span>
        <span className="block h-1 bg-stripes text-tone" />
        <Meter max={20} segments={[{ value: 12 }, { value: 3, pattern: "striped" }]} aria-valuetext="15 of 20, 3 deploying" />
      </td>
    </div>
  )
}
`
      const app = await createThemeApp({ "src/toned.tsx": toned })
      try {
        expect(await lint(["src/toned.tsx"], preset, app.dir)).toEqual([])
      } finally {
        await app.cleanup()
      }
    })

    it("still reports a tone color passed through className on a Lapis component", async () => {
      const app = await createThemeApp({
        "src/restyled.tsx": `import { ToggleGroupItem } from "@ctrl-k/lapis"\nexport const R = () => <ToggleGroupItem value="r42" className="border-tone">R42</ToggleGroupItem>\n`,
      })
      try {
        expect(codes(await lint(["src/restyled.tsx"], preset, app.dir))).toContain("shadcn(no-restyle)")
      } finally {
        await app.cleanup()
      }
    })

    it("matches only the Lapis stylesheet packages", () => {
      const { settings } = JSON.parse(readFileSync(preset, "utf8")) as { settings: { shadcn: { themeImports: string[] } } }
      const matches = (spec: string) => settings.shadcn.themeImports.some((pattern) => new RegExp(pattern).test(spec))
      for (const spec of ["@ctrl-k/lapis/globals.css", "@ctrl-k/lapis-react/globals.css", "@ctrl-k/lapis-tokens/css", "@ctrl-k/lapis-fonts"]) {
        expect(matches(spec), spec).toBe(true)
      }
      for (const spec of ["@ctrl-k/lapis-brand/theme.css", "@ctrl-k/lapisx/theme.css", "@acme/lapis/globals.css", "./lapis.css"]) {
        expect(matches(spec), spec).toBe(false)
      }
    })
  })
})
