import { rng } from "@/lib/log-fixtures"

const NAMES = ["account", "invoice", "member", "project", "session", "usage", "webhook", "workspace"]

/** A seeded TypeScript module of exactly `lines` lines, for the large Code demo and its e2e test. */
export function largeModule(lines: number, seed = 1): string {
  const r = rng(seed)
  const out = ["/** Generated API client. */", 'import { request } from "./request"', ""]
  for (let i = 1; out.length < lines; i++) {
    const name = NAMES[Math.floor(r() * NAMES.length)]!
    const type = name[0]!.toUpperCase() + name.slice(1)
    out.push(
      "/*",
      ` * Loads ${name} ${i}. Responses are cached for ${Math.floor(r() * 600)} seconds.`,
      " */",
      `export async function get${type}${i}(id: string, signal?: AbortSignal) {`,
      `  const response = await request(\`/v1/${name}s/\${id}?page=${i}\`, { method: "GET", signal })`,
      `  if (!response.ok) throw new Error("Couldn't load ${name} ${i}")`,
      `  return (await response.json()) as ${type}`,
      "}",
      ""
    )
  }
  return out.slice(0, lines).join("\n")
}
