#!/usr/bin/env node
// Asserts every syntax color in src/styles/code.css reaches WCAG AA (4.5:1) against
// the code block surface (bg-muted/50 composited over --background and over --card),
// in light and dark. Values are resolved from @ctrl-k/lapis-tokens' generated CSS.
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { formatHex, interpolate, parse, wcagContrast } from "culori"

const tokensPath = fileURLToPath(new URL("../../../packages/tokens/dist/css/tokens.css", import.meta.url))
const codePath = fileURLToPath(new URL("../src/styles/code.css", import.meta.url))

const MIN = 4.5
const SURFACE_ALPHA = 0.5 // bg-muted/50

/** Parses `selector { --a: b; }` blocks into { selector: Map(name -> value) }. */
function readBlocks(css) {
  const blocks = {}
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "")
  for (const [, selector, body] of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const vars = (blocks[selector.trim()] ??= new Map())
    for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) vars.set(name, value.trim())
  }
  return blocks
}

const tokens = readBlocks(readFileSync(tokensPath, "utf8"))
const code = readBlocks(readFileSync(codePath, "utf8"))

function resolver(...scopes) {
  const resolve = (value, depth = 0) => {
    const m = /^var\((--[\w-]+)\)$/.exec(value)
    if (!m) return value
    if (depth > 10) throw new Error(`var() cycle at ${value}`)
    for (const scope of scopes) if (scope.has(m[1])) return resolve(scope.get(m[1]), depth + 1)
    throw new Error(`Unresolved ${m[1]}`)
  }
  return resolve
}

const mix = (top, bottom, alpha) => interpolate([bottom, top], "rgb")(alpha)

let failures = 0
for (const [theme, selector] of [["light", ":root"], ["dark", ".dark"]]) {
  // Dark inherits :root for anything it doesn't override.
  const scopes = selector === ":root" ? [code[":root"], tokens[":root"]] : [code[".dark"], tokens[".dark"], code[":root"], tokens[":root"]]
  const resolve = resolver(...scopes)
  const color = (name) => parse(resolve(`var(${name})`))
  const muted = color("--muted")
  const surfaces = {
    "muted/50 on background": mix(muted, color("--background"), SURFACE_ALPHA),
    "muted/50 on card": mix(muted, color("--card"), SURFACE_ALPHA),
  }
  console.log(`\n${theme}`)
  for (const name of code[selector].keys()) {
    const fg = color(name)
    const ratios = Object.entries(surfaces).map(([label, bg]) => [label, wcagContrast(fg, bg)])
    const worst = Math.min(...ratios.map(([, r]) => r))
    const ok = worst >= MIN
    if (!ok) failures++
    console.log(
      `  ${ok ? "pass" : "FAIL"}  ${name.padEnd(20)} ${formatHex(fg)}  ${ratios.map(([l, r]) => `${r.toFixed(2)} (${l})`).join("  ")}`
    )
  }
}

if (failures) {
  console.error(`\n${failures} code color(s) below ${MIN}:1`)
  process.exit(1)
}
console.log(`\nAll code colors >= ${MIN}:1`)
