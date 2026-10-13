#!/usr/bin/env node
/**
 * Contrast audit over every preview scenario × theme plus a few docs pages.
 *
 *   pnpm --filter @ctrl-k/lapis-docs exec vite --port 4207   # in another shell
 *   node apps/docs/scripts/audit-contrast.mjs [--base http://localhost:4207] [--only slug] [--no-states]
 *
 * Writes apps/docs/contrast-audit.json and prints a markdown table of failures.
 * Requires Node >= 22.18 (imports the TypeScript helper via type stripping).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { auditPage, failuresOf } from "../e2e/lib/contrast.ts";

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const BASE = flag("--base") ?? "http://localhost:4207";
const ONLY = flag("--only");
const STATES = args.includes("--no-states") ? ["rest"] : ["rest", "hover", "focus"];
const CONCURRENCY = Number(flag("--jobs") ?? 6);
const THEMES = ["light", "dark"];
const PAGES = [
  "/",
  "/components",
  "/components/button",
  "/foundations/colors",
  "/guides/mcp",
  "/examples",
  "/examples/dashboard",
  "/examples/settings",
  "/examples/assistant",
  "/examples/onboarding",
  "/examples/auth",
];

const root = new URL("..", import.meta.url);
const scenarios = JSON.parse(readFileSync(new URL("scenarios.json", root), "utf8")).filter(
  (s) => !ONLY || s.slug === ONLY,
);

const jobs = [];
for (const s of scenarios)
  for (const theme of THEMES)
    jobs.push({ component: s.slug, scenario: s.scenarioId, theme, url: `/preview/${s.slug}/${s.scenarioId}?theme=${theme}` });
if (!ONLY)
  for (const p of PAGES)
    for (const theme of THEMES) jobs.push({ component: `page:${p}`, scenario: "-", theme, url: p, pageTheme: theme });

const browser = await chromium.launch();
const results = [];
const started = Date.now();

async function run(job) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    colorScheme: job.pageTheme ?? "light",
  });
  const page = await context.newPage();
  try {
    if (job.pageTheme) {
      // Docs pages: the theme provider reads localStorage; set the common keys and the class.
      await page.addInitScript((t) => {
        for (const k of ["theme", "lapis-theme", "vite-ui-theme", "lapis-docs-theme"]) localStorage.setItem(k, t);
      }, job.pageTheme);
    }
    await page.goto(BASE + job.url);
    await page.locator("#root > *").first().waitFor();
    if (job.url.startsWith("/preview/")) await page.locator('[data-testid="preview-stage"][data-ready="true"]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (job.pageTheme) {
      const isDark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
      if (isDark !== (job.pageTheme === "dark")) job.themeWarning = `page rendered ${isDark ? "dark" : "light"}`;
    }
    const findings = await auditPage(page, {
      states: job.pageTheme ? ["rest"] : STATES,
    });
    results.push({ ...job, findings });
  } catch (e) {
    results.push({ ...job, error: String(e?.message ?? e).split("\n")[0], findings: [] });
  } finally {
    await context.close();
  }
}

let next = 0;
let done = 0;
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      await run(job);
      done++;
      if (done % 25 === 0) process.stderr.write(`  ${done}/${jobs.length} (${Math.round((Date.now() - started) / 1000)}s)\n`);
    }
  }),
);
await browser.close();

results.sort((a, b) => jobs.indexOf(a) - jobs.indexOf(b));

// ---------- JSON ----------
const slim = (f) => {
  const { pass, ...rest } = f;
  return rest;
};
const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  states: STATES,
  summary: { jobs: results.length, errors: 0, failures: 0, disabledBelowThreshold: 0, uncertain: 0, measured: 0 },
  results: results.map((r) => {
    const failures = failuresOf(r.findings);
    const disabled = r.findings.filter((f) => f.disabled);
    const uncertain = r.findings.filter((f) => f.uncertain && !f.disabled && !f.pass);
    return {
      component: r.component,
      scenario: r.scenario,
      theme: r.theme,
      url: r.url,
      error: r.error,
      themeWarning: r.themeWarning,
      measured: r.findings.length,
      failures: failures.map(slim),
      disabled: disabled.map(slim),
      uncertain: uncertain.map(slim),
    };
  }),
};
for (const r of report.results) {
  report.summary.measured += r.measured;
  report.summary.failures += r.failures.length;
  report.summary.disabledBelowThreshold += r.disabled.filter((f) => f.ratio < f.required).length;
  report.summary.uncertain += r.uncertain.length;
  if (r.error) report.summary.errors++;
}
const outPath = fileURLToPath(new URL("contrast-audit.json", root));
writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n");

// ---------- markdown ----------
const lines = [];
lines.push(`# Contrast audit (${report.summary.failures} failures, ${report.summary.jobs} runs, ${Math.round((Date.now() - started) / 1000)}s)`);
lines.push("");
lines.push("| component | scenario | theme | state | kind | element | text | fg | bg | ratio | req | note |");
lines.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
const esc = (s) => String(s ?? "").replace(/\|/g, "\\|");
for (const r of report.results) {
  for (const f of r.failures) {
    lines.push(
      `| ${r.component} | ${r.scenario} | ${r.theme} | ${f.state}${f.target ? ` (${esc(f.target)})` : ""} | ${f.kind} | \`${esc(f.selector)}\` | ${esc(f.text)} | ${f.fg} | ${f.bg} | ${f.ratio.toFixed(2)} | ${f.required} | ${esc(f.note)} |`,
    );
  }
}
const errors = report.results.filter((r) => r.error || r.themeWarning);
if (errors.length) {
  lines.push("", "## Errors / warnings", "");
  for (const r of errors) lines.push(`- ${r.component}/${r.scenario} (${r.theme}): ${r.error ?? r.themeWarning}`);
}
const byComponent = {};
for (const r of report.results) byComponent[r.component] = (byComponent[r.component] ?? 0) + r.failures.length;
lines.push("", "## Failures by component", "");
for (const [c, n] of Object.entries(byComponent).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])) lines.push(`- ${c}: ${n}`);
console.log(lines.join("\n"));
console.error(`\nWrote ${outPath}`);
