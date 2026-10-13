#!/usr/bin/env node
/**
 * Mobile audit for the Lapis docs + every component preview.
 *
 *   pnpm exec vite --port 4208 --strictPort &   # in apps/docs
 *   node scripts/audit-mobile.mjs [--base http://localhost:4208] [--only slug,slug] [--concurrency 6]
 *
 * Writes apps/docs/mobile-audit.json and prints a markdown summary.
 * Checks live in e2e/lib/mobile.ts (shared with e2e/mobile.spec.ts); Node >= 22.18
 * loads that file with built-in type stripping.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import {
  DOCS_PAGES,
  HOVER_REVEAL_PATTERNS,
  OVERLAY_SLUGS,
  VIEWPORTS,
  checkDocsMobileUX,
  checkInputFontSize,
  checkOverflow,
  checkOverlay,
  checkTouchTargets,
  gotoReady,
  mobileContextOptions,
  openMobileNav,
  previewPath,
  runAxe,
  setRootFontSize,
} from "../e2e/lib/mobile.ts";

const here = dirname(fileURLToPath(import.meta.url));
const docsRoot = join(here, "..");
const repoRoot = join(docsRoot, "..", "..");

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const BASE = arg("base", "http://localhost:4208");
const CONCURRENCY = Number(arg("concurrency", "6"));
const only = arg("only", "")?.split(",").filter(Boolean) ?? [];

let scenarios = JSON.parse(readFileSync(join(docsRoot, "scenarios.json"), "utf8"));
if (!Array.isArray(scenarios)) scenarios = scenarios.scenarios;
if (only.length) scenarios = scenarios.filter((s) => only.includes(s.slug));

/** Preview runs: 375 in both themes, 320 and 768 light only. */
const RUNS = [
  { vp: VIEWPORTS.se, theme: "light" },
  { vp: VIEWPORTS.phone, theme: "light" },
  { vp: VIEWPORTS.phone, theme: "dark" },
  { vp: VIEWPORTS.tablet, theme: "light" },
];

const browser = await chromium.launch();
const contexts = new Map();
async function ctxFor(vp) {
  if (!contexts.has(vp.name)) {
    contexts.set(vp.name, await browser.newContext({ ...mobileContextOptions(vp), baseURL: BASE }));
  }
  return contexts.get(vp.name);
}

async function pool(items, fn) {
  const results = [];
  let i = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (i < items.length) {
        const idx = i++;
        results[idx] = await fn(items[idx]);
        done++;
        if (done % 50 === 0) process.stderr.write(`  ${done}/${items.length}\n`);
      }
    }),
  );
  return results;
}

async function withPage(vp, fn) {
  const ctx = await ctxFor(vp);
  const page = await ctx.newPage();
  try {
    return await fn(page);
  } catch (e) {
    return { error: e.message.split("\n")[0] };
  } finally {
    await page.close();
  }
}

const report = {
  base: BASE,
  generatedAt: new Date().toISOString(),
  overflow: [],
  targets: [],
  overlays: [],
  textZoom: [],
  inputZoom: [],
  docsOverflow: [],
  docsUX: [],
  hoverOnly: [],
  axe: [],
};

/* 1 + 2: overflow and touch targets on every preview ---------------------- */
process.stderr.write(`previews: ${scenarios.length} scenarios x ${RUNS.length} runs\n`);
const jobs = scenarios.flatMap((s) => RUNS.map((r) => ({ ...s, ...r })));
await pool(jobs, async (job) =>
  withPage(job.vp, async (page) => {
    await gotoReady(page, previewPath(job.slug, job.scenarioId, job.theme));
    const key = { slug: job.slug, scenarioId: job.scenarioId, viewport: job.vp.name, theme: job.theme };
    const ov = await checkOverflow(page);
    report.overflow.push({ ...key, ...ov });
    // Target size is theme-independent; measure once per viewport.
    if (job.theme === "light") report.targets.push({ ...key, ...(await checkTouchTargets(page)) });
    // 4: text resize at 375.
    if (job.vp.name === "375" && job.theme === "light") {
      const small = await checkInputFontSize(page);
      if (small.length) report.inputZoom.push({ ...key, inputs: small });
      await setRootFontSize(page, 20);
      report.textZoom.push({ ...key, ...(await checkOverflow(page)) });
    }
  }),
);

/* 3: overlays ------------------------------------------------------------- */
const overlayScenarios = scenarios.filter((s) => OVERLAY_SLUGS.includes(s.slug));
process.stderr.write(`overlays: ${overlayScenarios.length}\n`);
await pool(
  overlayScenarios.flatMap((s) => [VIEWPORTS.se, VIEWPORTS.phone].map((vp) => ({ ...s, vp }))),
  async (job) =>
    withPage(job.vp, async (page) => {
      await gotoReady(page, previewPath(job.slug, job.scenarioId));
      const r = await checkOverlay(page, job.slug);
      report.overlays.push({ slug: job.slug, scenarioId: job.scenarioId, viewport: job.vp.name, ...r });
    }),
);

/* 1 + 2 on docs pages ----------------------------------------------------- */
await pool(
  DOCS_PAGES.flatMap((path) => [VIEWPORTS.se, VIEWPORTS.phone, VIEWPORTS.tablet].map((vp) => ({ path, vp }))),
  async ({ path, vp }) =>
    withPage(vp, async (page) => {
      await gotoReady(page, path);
      const ov = await checkOverflow(page);
      const tt = await checkTouchTargets(page);
      report.docsOverflow.push({ page: path, viewport: vp.name, ...ov, targets: tt });
    }),
);

/* 5: docs UX -------------------------------------------------------------- */
report.docsUX = await withPage(VIEWPORTS.phone, (page) => checkDocsMobileUX(page));

/* 7: axe ------------------------------------------------------------------ */
for (const path of ["/", "/components", "/components/button", "/components/form"]) {
  for (const navOpen of [false, true]) {
    const r = await withPage(VIEWPORTS.phone, async (page) => {
      await gotoReady(page, path);
      if (navOpen) await openMobileNav(page);
      return runAxe(page);
    });
    report.axe.push({ page: path, navOpen, viewport: "375", violations: Array.isArray(r) ? r : [], error: r.error });
  }
}

await Promise.all([...contexts.values()].map((c) => c.close()));
await browser.close();

/* 6: hover-only affordances (static scan) --------------------------------- */
function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (f === "node_modules" || f === "__tests__") return [];
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".tsx") ? [p] : [];
  });
}
const EXCLUDE = /data-closed:|data-ending-style:|data-starting-style:|fade-out|data-behind:|data-limited:|group-data-\[checked=true\]|data-active:after:opacity-100/;
for (const file of [...walk(join(repoRoot, "packages/react/src/components")), ...walk(join(docsRoot, "src"))]) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      for (const re of HOVER_REVEAL_PATTERNS) {
        const m = line.match(re);
        if (!m) continue;
        // State-driven opacity (open/close animations, checked indicators) is not hover-only.
        const cleaned = line.replace(/\S*(data-closed|data-ending-style|data-starting-style|data-behind|data-limited|data-\[checked=true\]|data-active)\S*/g, "");
        if (!re.test(cleaned) || EXCLUDE.test(m[0])) continue;
        report.hoverOnly.push({ file: relative(repoRoot, file), line: i + 1, match: m[0], text: line.trim().slice(0, 160) });
        break;
      }
    });
}

writeFileSync(join(docsRoot, "mobile-audit.json"), JSON.stringify(report, null, 2));

/* Markdown summary -------------------------------------------------------- */
const md = [];
const group = (rows, keyFn) => {
  const m = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
};

md.push("# Lapis mobile audit", "", `Base: ${BASE} — ${report.generatedAt}`, "");

const ovFails = report.overflow.filter((r) => r.overflows);
md.push(`## 1. Overflow (previews) — ${ovFails.length}/${report.overflow.length} runs overflow`, "");
for (const [slug, rows] of group(ovFails, (r) => `${r.slug}/${r.scenarioId}`)) {
  md.push(`- **${slug}**: ${rows.map((r) => `${r.viewport}${r.theme === "dark" ? "d" : ""} (sw ${r.scrollWidth})`).join(", ")}`);
  const off = rows[0].offenders.slice(0, 2).map((o) => `\`${o.selector}\` right=${o.right}`);
  if (off.length) md.push(`  - ${off.join("; ")}`);
}
const docOv = report.docsOverflow.filter((r) => r.overflows);
md.push("", `### Docs pages — ${docOv.length}/${report.docsOverflow.length} overflow`, "");
for (const r of docOv) md.push(`- **${r.page}** @${r.viewport}: sw ${r.scrollWidth}; ${r.offenders.slice(0, 2).map((o) => `\`${o.selector}\``).join("; ")}`);

const tFails = report.targets.filter((r) => r.fails?.length);
const totalFails = report.targets.reduce((n, r) => n + (r.fails?.length ?? 0), 0);
const totalWarns = report.targets.reduce((n, r) => n + (r.warns?.length ?? 0), 0);
md.push("", `## 2. Touch targets (previews) — ${totalFails} failures in ${tFails.length} runs; ${totalWarns} warnings (<44px)`, "");
for (const [slug, rows] of group(tFails, (r) => `${r.slug}/${r.scenarioId}`)) {
  const vps = rows.map((r) => r.viewport).join(",");
  const names = [...new Set(rows.flatMap((r) => r.fails.map((t) => `${t.name} ${t.effWidth}x${t.effHeight}`)))].slice(0, 4);
  md.push(`- **${slug}** [${vps}]: ${names.join("; ")}`);
}
const docT = report.docsOverflow.filter((r) => r.targets?.fails?.length);
md.push("", "### Docs pages", "");
for (const r of docT) {
  md.push(`- **${r.page}** @${r.viewport}: ${r.targets.fails.length} fail — ${[...new Set(r.targets.fails.map((t) => `${t.name} ${t.effWidth}x${t.effHeight}`))].slice(0, 4).join("; ")}`);
}

const oIssues = report.overlays.filter((r) => r.issues?.length || r.error);
md.push("", `## 3. Overlays — ${oIssues.length}/${report.overlays.length} runs with issues`, "");
for (const [slug, rows] of group(report.overlays, (r) => `${r.slug}/${r.scenarioId}`)) {
  for (const r of rows) {
    const bits = [
      r.opened ? `opened ${r.popupSlot} ${Math.round(r.box.width)}x${Math.round(r.box.height)}` : r.note ?? r.error,
      r.tooltipPersists !== undefined ? `persists=${r.tooltipPersists}` : "",
      r.issues?.length ? `**${r.issues.join("; ")}**` : r.opened ? "ok" : "",
    ].filter(Boolean);
    md.push(`- ${slug} @${r.viewport}: ${bits.join(" — ")}`);
  }
}

const zFails = report.textZoom.filter((r) => r.overflows);
md.push("", `## 4. Text resize (root 20px @375) — ${zFails.length}/${report.textZoom.length} overflow`, "");
for (const r of zFails) md.push(`- **${r.slug}/${r.scenarioId}**: sw ${r.scrollWidth}; ${r.offenders.slice(0, 2).map((o) => `\`${o.selector}\``).join("; ")}`);

md.push("", `### Text inputs < 16px (iOS Safari zooms on focus) — ${report.inputZoom.length} scenarios`, "");
for (const [slot, rows] of group(report.inputZoom.flatMap((r) => r.inputs.map((i) => ({ ...i, id: `${r.slug}/${r.scenarioId}` }))), (i) => `${i.name} ${i.fontSize}px`)) {
  md.push(`- \`${slot}\`: ${[...new Set(rows.map((r) => r.id))].join(", ")}`);
}

md.push("", "## 5. Docs mobile UX (375)", "");
for (const c of Array.isArray(report.docsUX) ? report.docsUX : [{ name: "run", pass: false, detail: report.docsUX.error }]) {
  md.push(`- ${c.pass ? "PASS" : c.severity === "warn" ? "WARN" : "FAIL"} ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
}

md.push("", `## 6. Hover-only affordances — ${report.hoverOnly.length}`, "");
for (const h of report.hoverOnly) md.push(`- ${h.file}:${h.line} \`${h.match}\``);

md.push("", "## 7. Axe @375", "");
for (const a of report.axe) {
  md.push(`- ${a.page} nav ${a.navOpen ? "open" : "closed"}: ${a.error ? `error ${a.error}` : a.violations.length ? a.violations.map((v) => `${v.id} (${v.impact}, ${v.nodes.length})`).join(", ") : "0 violations"}`);
}

console.log(md.join("\n"));
