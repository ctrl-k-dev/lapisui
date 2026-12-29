/**
 * Seeded log generators for the LogViewer demos and e2e tests.
 *
 * Everything here is pure: the same seed gives the same bytes, and no clock,
 * locale or time zone is read. Timestamps are built from a fixed base time
 * as plain ISO strings.
 */

/** Small, fast, seedable PRNG (mulberry32). Returns floats in [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const BASE_TIME = Date.UTC(2026, 11, 15, 14, 2, 0)

/** `2026-12-15T14:02:31.207Z` for `offsetMs` after the fixed base time. */
export function isoAt(offsetMs: number): string {
  return new Date(BASE_TIME + offsetMs).toISOString()
}

const esc = (code: string, text: string) => `\u001b[${code}m${text}\u001b[0m`
const dim = (t: string) => esc("2", t)
const bold = (t: string) => esc("1", t)
const red = (t: string) => esc("31", t)
const green = (t: string) => esc("32", t)
const yellow = (t: string) => esc("33", t)
const cyan = (t: string) => esc("36", t)

const pick = <T>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1))

const DIRS = ["auth", "billing", "cache", "db", "editor", "http", "jobs", "queue", "search", "ui", "utils", "web"]
const FILES = ["client", "config", "handler", "index", "model", "parser", "router", "schema", "service", "store", "types", "worker"]
const PACKAGES = ["@acme/core", "@acme/ui", "@acme/api", "react", "react-dom", "zod", "vite", "vitest", "typescript", "tailwindcss", "lodash-es", "date-fns", "undici", "pino", "esbuild"]

/**
 * A GitHub Actions style CI build log: ANSI colours, ISO timestamps, a few
 * warnings, one failed test, one exception with a stack trace and a failed
 * build at the end. Roughly `lines` lines (the story always fits in 300+).
 */
export function ciBuildLog(seed = 7, lines = 2000): string {
  const r = rng(seed)
  const out: string[] = []
  let t = 0
  const log = (text: string) => {
    t += int(r, 1, 90)
    out.push(`${isoAt(t)} ${text}`)
  }
  const group = (name: string) => log(`##[group]${name}`)
  const endGroup = () => log("##[endgroup]")

  group("Run actions/checkout@v4")
  log("Syncing repository: acme/web")
  log(`Fetching the repository`)
  log(`${cyan("[command]")}/usr/bin/git -c protocol.version=2 fetch --depth=1 origin +refs/heads/main`)
  log(`HEAD is now at 4f43cba Add log colour tokens`)
  endGroup()
  group("Run pnpm install --frozen-lockfile")
  log("Lockfile is up to date, resolution step is skipped")
  log("Progress: resolved 1, reused 0, downloaded 0, added 0")

  // Install: about 14% of the log.
  const installLines = Math.floor(lines * 0.14)
  for (let i = 0; i < installLines; i++) {
    const pkg = pick(r, PACKAGES)
    const ver = `${int(r, 1, 9)}.${int(r, 0, 30)}.${int(r, 0, 12)}`
    if (r() < 0.3) log(`Progress: resolved ${i + 2}, reused ${i + 1}, downloaded ${int(r, 0, 40)}, added ${i}`)
    else log(`${green("+")} ${pkg} ${ver}`)
    if (i === Math.floor(installLines * 0.4)) {
      log(`${yellow("WARN")} deprecated ${pkg}@${ver}: this package is no longer maintained`)
    }
  }
  log("Done in 11.4s")
  endGroup()

  group("Run pnpm build")
  log(`${dim("$")} vite build`)
  log(`${cyan("vite v7.1.4")} ${green("building for production...")}`)
  // Build: about 40% of the log, with warnings sprinkled in.
  const buildLines = Math.floor(lines * 0.4)
  let warnings = 0
  for (let i = 0; i < buildLines; i++) {
    const file = `src/${pick(r, DIRS)}/${pick(r, FILES)}.ts`
    const roll = r()
    if (roll < 0.012 && warnings < 14) {
      warnings++
      log(`${yellow("warning")} ${file}:${int(r, 3, 400)}:${int(r, 1, 60)} ${bold("TS6133")}: '${pick(r, FILES)}' is declared but its value is never read.`)
    } else if (roll < 0.35) {
      log(`${dim("transforming")} ${file} ${dim(`(${int(r, 2, 80)} ms)`)}`)
    } else if (roll < 0.6) {
      const kb = (r() * 90 + 0.5).toFixed(2)
      log(`${green("✓")} dist/assets/${pick(r, FILES)}-${int(r, 10000, 99999).toString(36)}.js  ${kb} kB │ gzip: ${(Number(kb) / 3).toFixed(2)} kB`)
    } else {
      log(`${dim("resolving")} ${file} -> ${pick(r, PACKAGES)}`)
    }
  }
  log(`${green("✓")} built in 8.31s`)
  endGroup()

  group("Run pnpm test")
  log(`${dim("$")} vitest run`)
  const testLines = Math.floor(lines * 0.4)
  const failAt = Math.floor(testLines * 0.55)
  for (let i = 0; i < testLines; i++) {
    const file = `src/${pick(r, DIRS)}/${pick(r, FILES)}.test.ts`
    if (i === failAt) {
      log(`${red("FAIL")} src/billing/invoice.test.ts > total > rounds to the nearest cent`)
      log(red("AssertionError: expected 10.04 to be 10.05 // Object.is equality"))
      log("")
      log(green("- Expected"))
      log(red("+ Received"))
      log("")
      log(green("- 10.05"))
      log(red("+ 10.04"))
      log("")
      log(` ${cyan("❯")} src/billing/invoice.test.ts:48:31`)
      continue
    }
    if (i === failAt + 40) {
      // An exception with a stack trace, from a worker.
      // The frames come straight from the worker's stderr, so they carry no timestamp.
      log("TypeError: Cannot read properties of undefined (reading 'id')")
      out.push("    at loadAccount (src/db/model.ts:112:24)")
      out.push("    at async handler (src/http/handler.ts:57:12)")
      out.push("    at async Router.dispatch (src/http/router.ts:203:9)")
      out.push("    at async node:internal/process/task_queues:105:5")
      continue
    }
    if (r() < 0.06) log(`${yellow("WARN")} ${file}: slow test (${int(r, 800, 4000)} ms)`)
    else log(`${green("✓")} ${file} ${dim(`(${int(r, 2, 40)} tests)`)} ${int(r, 4, 600)}ms`)
  }
  log(` ${bold("Test Files")}  1 failed | ${int(r, 80, 140)} passed`)
  log(`      ${bold("Tests")}  1 failed | ${int(r, 600, 900)} passed`)
  endGroup()

  group("Run pnpm deploy")
  log(`${red("ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL")} @acme/web@0.0.0 test: \`vitest run\``)
  log(`Exit status 1`)
  log(`##[error]Process completed with exit code 1.`)
  log(`${red("Build failed")} after 1m 12s`)
  endGroup()
  return out.join("\n") + "\n"
}

const ROUTES = [
  "/api/users/{n}",
  "/api/orders",
  "/api/orders/{n}/items",
  "/api/search?q=lapis&page={n}",
  "/healthz",
  "/static/app.{n}.js",
  "/api/sessions",
]
const MESSAGES = [
  "cache hit for key user:{n}",
  "loaded config from https://config.acme.dev/v2/settings.json",
  "queued job {id} for worker pool-{n}",
  "connection from {ip} accepted",
  "flushed {n} rows in {ms} ms",
  "response size {kb} KB",
  'rejected token "expired" for {id}',
  "retrying upstream request, attempt {n} of 3",
]

const hex = (r: () => number, n: number) => {
  let s = ""
  for (let i = 0; i < n; i++) s += "0123456789abcdef"[Math.floor(r() * 16)]
  return s
}
const uuid = (r: () => number) => `${hex(r, 8)}-${hex(r, 4)}-4${hex(r, 3)}-a${hex(r, 3)}-${hex(r, 12)}`
const ip = (r: () => number) => `10.${int(r, 0, 255)}.${int(r, 0, 255)}.${int(r, 1, 254)}`

function fill(r: () => number, template: string): string {
  return template
    .replace(/\{n\}/g, () => String(int(r, 1, 9999)))
    .replace(/\{ms\}/g, () => String(int(r, 2, 900)))
    .replace(/\{kb\}/g, () => (r() * 90 + 0.2).toFixed(1))
    .replace(/\{id\}/g, () => uuid(r))
    .replace(/\{ip\}/g, () => ip(r))
}

/**
 * A plain server log with no ANSI colour, for the `syntax` demo: level
 * words, ISO timestamps, URLs, numbers with units, ids and IPs. `startMs`
 * moves the first timestamp, so a stream can continue where it stopped.
 */
export function serverLog(seed = 11, lines = 400, startMs = 0): string {
  const r = rng(seed)
  const out: string[] = []
  let t = startMs
  for (let i = 0; i < lines; i++) {
    t += int(r, 5, 900)
    const roll = r()
    const ts = isoAt(t)
    if (roll < 0.04) {
      out.push(`${ts} ERROR [db] query failed after ${int(r, 2, 9)}.${int(r, 0, 9)} s: connection to ${ip(r)}:5432 refused (request ${uuid(r)})`)
    } else if (roll < 0.14) {
      out.push(`${ts} WARN  [http] slow request ${pick(r, ["GET", "POST", "PUT"])} ${fill(r, pick(r, ROUTES))} took ${int(r, 800, 4000)} ms`)
    } else if (roll < 0.5) {
      const method = pick(r, ["GET", "GET", "GET", "POST", "PUT", "DELETE"])
      const status = pick(r, [200, 200, 200, 201, 204, 301, 304, 404, 500])
      out.push(`${ts} INFO  [http] ${method} ${fill(r, pick(r, ROUTES))} ${status} ${int(r, 2, 600)} ms ${fill(r, "{kb} KB")} id=${hex(r, 12)}`)
    } else if (roll < 0.62) {
      out.push(`${ts} DEBUG [cache] ${fill(r, pick(r, MESSAGES))}`)
    } else if (roll < 0.66) {
      out.push(`${ts} TRACE [sched] tick ${int(r, 1, 99999)} next=${isoAt(t + 30_000)}`)
    } else if (roll < 0.7) {
      out.push(`${ts} INFO  [test] PASS src/${pick(r, DIRS)}/${pick(r, FILES)}.test.ts:${int(r, 1, 300)}:${int(r, 1, 80)} (${int(r, 2, 90)} ms)`)
    } else {
      out.push(`${ts} INFO  [app] ${fill(r, pick(r, MESSAGES))}`)
    }
  }
  return out.join("\n") + "\n"
}

/** One JSON-lines request log. Nested `req` and `user` objects for `columns` paths. */
export function jsonLines(seed = 21, lines = 300): string {
  const r = rng(seed)
  const out: string[] = []
  let t = 0
  for (let i = 0; i < lines; i++) {
    t += int(r, 5, 700)
    const status = pick(r, [200, 200, 200, 200, 201, 204, 304, 400, 404, 500, 503])
    const level = status >= 500 ? "error" : status >= 400 ? "warn" : "info"
    const method = pick(r, ["GET", "GET", "POST", "PUT", "DELETE"])
    const path = fill(r, pick(r, ROUTES))
    const msg =
      status >= 500
        ? pick(r, ["upstream timed out", "database unavailable", "unhandled exception in handler"])
        : status >= 400
          ? pick(r, ["validation failed", "not found", "token expired"])
          : "request completed"
    out.push(
      JSON.stringify({
        ts: isoAt(t),
        level,
        req: { method, path, ip: ip(r) },
        status,
        user: { id: r() < 0.15 ? null : `u_${int(r, 1000, 9999)}` },
        ms: int(r, 2, 1800),
        msg,
      }),
    )
  }
  return out.join("\n") + "\n"
}

/** Long lines for the wrap demo: URLs, minified JSON, CJK text and plain prose. */
export function wrapLog(seed = 5): string {
  const r = rng(seed)
  const out: string[] = []
  for (let i = 0; i < 40; i++) {
    const roll = i % 5
    if (roll === 0) {
      out.push(
        `${isoAt(i * 1000)} INFO fetched https://cdn.acme.dev/assets/${hex(r, 24)}/bundle.${hex(r, 8)}.min.js?v=${int(r, 1, 999)}&source=build&region=ca-central-1&token=${hex(r, 40)}`,
      )
    } else if (roll === 1) {
      out.push(
        JSON.stringify({ ts: isoAt(i * 1000), level: "info", msg: "deploy finished", targets: ["staging-1", "staging-2", "prod-eu-1", "prod-us-1"], duration_ms: int(r, 1000, 90000), checks: { health: "ok", smoke: "ok", migrations: "skipped" } }),
      )
    } else if (roll === 2) {
      out.push(`${isoAt(i * 1000)} INFO 构建完成：已成功编译 ${int(r, 10, 400)} 个模块，生成 ${int(r, 2, 40)} 个文件，总耗时 ${int(r, 2, 90)} 秒。ビルドが完了しました。모든 테스트가 통과했습니다.`)
    } else if (roll === 3) {
      out.push(`${isoAt(i * 1000)} WARN the quick brown fox jumps over the lazy dog while the build pipeline waits for the remote cache to answer, which it rarely does within the configured timeout of thirty seconds`)
    } else {
      out.push(`${isoAt(i * 1000)} INFO short line ${i}`)
    }
  }
  return out.join("\n") + "\n"
}

/**
 * 20,000 lines for jumps under word wrap: one character each, except the first
 * and lines 9,801 to 10,200. Those have five words of 30 characters. In a
 * viewer 39 to 60 columns wide a row holds one word, so they take five rows,
 * and counting characters says three or four, whatever the font's exact width.
 */
export function longWordsLog(): string {
  const long = ["a", "b", "c", "d", "e"].map((c) => c.repeat(30)).join(" ") + "\n"
  return long + "x\n".repeat(9_799) + long.repeat(400) + "x\n".repeat(9_800)
}

const LARGE_TEMPLATES = [
  "INFO  [http] GET /api/users/{a} 200 {b} ms",
  "INFO  [http] POST /api/orders 201 {b} ms id={a}",
  "DEBUG [cache] hit user:{a} ttl={b}s",
  "DEBUG [cache] miss order:{a}",
  "INFO  [db] query ok rows={a} in {b} ms",
  "INFO  [queue] job {a} done in {b} ms",
  "TRACE [sched] tick {a}",
  "INFO  [app] connection from 10.0.{b}.{c} accepted",
  "INFO  [http] GET /static/app.{a}.js 304 {c} ms",
  "DEBUG [auth] verified session {a} for user u_{b}",
  "INFO  [http] upstream timeout after {b} ms, retrying (attempt {c} of 3)",
  "INFO  [app] flushed {a} rows",
]

/**
 * Yields `lines` log lines in strings of `chunkLines` lines each, without
 * ever holding the whole log: 1,000,000 lines is about 110 MB and takes
 * under a second. Every 40th line is a warning, every 600th an error and
 * every 20,000th a failed test.
 */
export function* largeLogChunks(seed: number, lines: number, chunkLines = 50_000): Generator<string, void, void> {
  const r = rng(seed)
  let n = 0
  while (n < lines) {
    const count = Math.min(chunkLines, lines - n)
    const chunk: string[] = []
    for (let i = 0; i < count; i++, n++) {
      const a = (r() * 100000) | 0
      const b = (r() * 900) | 0
      const c = (r() * 250) | 0
      let line: string
      if (n % 20000 === 19999) line = `FAIL src/gen/case-${a}.test.ts > case ${n + 1}`
      else if (n % 600 === 599) line = `ERROR [db] query failed after ${b} ms: connection reset by peer (code ${a})`
      else if (n % 40 === 39) line = `WARN  [http] slow request GET /api/orders/${a} took ${b + 800} ms`
      else line = LARGE_TEMPLATES[(a + b) % LARGE_TEMPLATES.length]!.replace("{a}", String(a)).replace("{b}", String(b)).replace("{c}", String(c))
      // A zero-padded line number keeps the lines a similar width.
      chunk.push(`${String(n + 1).padStart(7, "0")} ${isoAt(n * 7)} ${line}`)
    }
    yield chunk.join("\n") + "\n"
  }
}

/** The whole large log as one string. Prefer `largeLogChunks` above ~100k lines. */
export function largeLog(seed: number, lines: number): string {
  let all = ""
  for (const chunk of largeLogChunks(seed, lines)) all += chunk
  return all
}
