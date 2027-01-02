// Bundles tiny consumer entries against the built dist (run `pnpm build`
// first) and checks that tree shaking works: importing Button from the barrel
// must not drag in cmdk, recharts, dialog or command code, and must stay
// within the size budget.
//
// The consumer is a scratch dir whose node_modules links to the workspace
// packages, so every specifier goes through the real package.json `exports`
// maps. Before bundling, Node resolves each public subpath and server-renders
// a Button from it, and the chart library is checked to be private: no subpath
// reaches the chart internals, and no public declaration mentions Recharts.
//
//   pnpm --filter @ctrl-k/lapis-react size
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const pkgDir = fileURLToPath(new URL("..", import.meta.url));
const dist = `${pkgDir}dist/`;
const metaDir = fileURLToPath(new URL("../../lapis/", import.meta.url));
const metaBuilt = existsSync(`${metaDir}dist/components/button.js`);
const workDir = `${pkgDir}.bundle-check/`;

// Budget (min+gzip bytes), shared by every case: measured ~20 kB, mostly
// Base UI button internals, + ~5%. Raise deliberately.
const budget = 21_100;
// Sizes count what an import loads up front: the entry chunk and its static
// imports. Lazy chunks are listed under each case.
//
// An icon-only control's tooltip is one of those: it brings floating-ui, more
// code than Button itself, and loads on the first hover or focus.
const FLOATING_UI = [/@base-ui[\\/]react[\\/]floating-ui-react[\\/]|@floating-ui[\\/](dom|core|react)[\\/]/, "floating-ui"];
// Code loads its highlighter after mount.
const HIGHLIGHTER = [/@pierre[\\/]highlights|code-highlight-all\.js$/, "@pierre/highlights"];
// Themes are the app's to bring. The module with every lexer also exports them all,
// so look for a theme's data: tree shaking leaves a `new TextEncoder()` of theirs.
const THEMES = [/@pierre[\\/]highlights[\\/]dist[\\/]themes([\\/]|\.js$)/, "@pierre/highlights themes", /\bappearance\b/];
const cases = [
  ["barrel", "@ctrl-k/lapis-react"],
  ["flat subpath", "@ctrl-k/lapis-react/button"],
  ["shadcn subpath", "@ctrl-k/lapis-react/components/button"],
  ["meta", "@ctrl-k/lapis", true],
  ["meta subpath", "@ctrl-k/lapis/button", true],
].map(([kind, spec, meta]) => ({
  name: `${kind}: import { Button } from "${spec}"`,
  spec,
  code: `export { Button } from "${spec}"`,
  budget,
  forbidModules: [FLOATING_UI, [/lib[\\/]label-tooltip\.js$/, "label-tooltip.js"]],
  optional: meta && !metaBuilt,
}));

cases.push({
  name: 'A2UI without charts: import { A2uiSurface } from "@ctrl-k/lapis/a2ui"',
  spec: "@ctrl-k/lapis/a2ui",
  code: 'export { A2uiSurface } from "@ctrl-k/lapis/a2ui"',
  budget: 40_960,
  forbidModules: [[/components[\\/]a2ui-chart\.js$/, "A2UI chart renderer"], [/[/\\]zod[/\\]/, "protocol validator"]],
  optional: !metaBuilt,
  skipRender: true,
});

// The CSP hash of the default theme script, as the theming guide publishes it.
const publishedHash = readFileSync(
  fileURLToPath(new URL("../../../apps/docs/src/lib/theme-script-hash.ts", import.meta.url)),
  "utf8",
).match(/"(sha256-[^"]+)"/)[1];
// Measured ~1.6 kB (provider + script) and ~25.5 kB (switch: Base UI toggle
// group and its composite internals, three lucide icons), + 20%.
const THEME_BUDGET = 1_950;
const THEME_SWITCH_BUDGET = 31_300;
// Measured ~16.3 kB (Base UI meter and its shared render internals), + 20%.
const METER_BUDGET = 19_600;
// Measured ~1.65 kB (clock, formatting, provider), + 20%.
const TIMESTAMP_BUDGET = 2_000;

// Markdown has its own budget: measured ~90.4 kB, of which ~52 kB is
// react-markdown + remark-gfm, + 20%. The `forbidden` check also guards that
// the Button cases above never pull it in.
cases.push({
  name: `markdown: import { Markdown } from "@ctrl-k/lapis-react/markdown"`,
  spec: "@ctrl-k/lapis-react/markdown",
  code: `export { Markdown } from "@ctrl-k/lapis-react/markdown"`,
  budget: 111_100,
  allow: ["markdown"],
  forbidModules: [HIGHLIGHTER],
  forbidAnywhere: [THEMES],
  skipRender: true,
});

// Theming: the provider and script must not pull in the switch's ToggleGroup
// (or Button). Budgets: measured + 20%, see README. `script` cases also check
// that the pre-paint script survives the consumer's minifier byte for byte.
cases.push(
  {
    name: `theme: import { ThemeProvider, ThemeScript } from "@ctrl-k/lapis-react"`,
    spec: "@ctrl-k/lapis-react",
    code: `export { ThemeProvider, ThemeScript, themeScript, useTheme } from "@ctrl-k/lapis-react"`,
    budget: THEME_BUDGET,
    forbid: ["toggle group", "button"],
    script: true,
    skipRender: true,
  },
  {
    name: `theme switch: import { ThemeSwitch } from "@ctrl-k/lapis/theme-switch"`,
    spec: "@ctrl-k/lapis/theme-switch",
    code: `export { ThemeSwitch } from "@ctrl-k/lapis/theme-switch"`,
    budget: THEME_SWITCH_BUDGET,
    allow: ["toggle group"],
    optional: !metaBuilt,
    skipRender: true,
  },
);

// Meter: Base UI meter, nothing from Progress, Button or the other cases.
cases.push({
  name: `meter: import { Meter } from "@ctrl-k/lapis-react"`,
  spec: "@ctrl-k/lapis-react",
  code: `export { Meter, MeterLabel, MeterValue } from "@ctrl-k/lapis-react"`,
  budget: METER_BUDGET,
  skipRender: true,
});

// Timestamp: no Base UI at all, just React and Intl. Budget: measured + 20%.
cases.push({
  name: `timestamp: import { Timestamp } from "@ctrl-k/lapis-react"`,
  spec: "@ctrl-k/lapis-react",
  code: `export { Timestamp, TimestampProvider } from "@ctrl-k/lapis-react"`,
  budget: TIMESTAMP_BUDGET,
  forbid: ["button"],
  skipRender: true,
});

// Copy: the hook alone needs neither Button nor icons.
// Measured ~0.5 kB, ~22.7 kB and ~26.5 kB, + 20%.
cases.push(
  {
    name: `copy hook: import { useCopy } from "@ctrl-k/lapis-react"`,
    spec: "@ctrl-k/lapis-react",
    code: `export { useCopy } from "@ctrl-k/lapis-react"`,
    budget: 600,
    forbid: ["button"],
    forbidModules: [[/lucide-react|@base-ui/, "icons or Base UI"]],
    skipRender: true,
  },
  {
    name: `copy button: import { CopyButton } from "@ctrl-k/lapis-react"`,
    spec: "@ctrl-k/lapis-react",
    code: `export { CopyButton } from "@ctrl-k/lapis-react"`,
    budget: 27_900,
    skipRender: true,
  },
  {
    name: `copy field: import { CopyField } from "@ctrl-k/lapis-react"`,
    spec: "@ctrl-k/lapis-react",
    code: `export { CopyField } from "@ctrl-k/lapis-react"`,
    budget: 32_500,
    skipRender: true,
  },
);

// Code: measured ~29.4 kB: Button with its icon and tooltip trigger ~23 kB,
// Badge, and ~5 kB for the lines, virtual scrolling and languages map. + 20%.
// The highlighter is lazy: ~24 kB plus the language, or ~250 kB for all of them.
cases.push({
  name: `code: import { Code } from "@ctrl-k/lapis-react"`,
  spec: "@ctrl-k/lapis-react",
  code: `export { Code } from "@ctrl-k/lapis-react"`,
  budget: 36_100,
  forbidModules: [HIGHLIGHTER],
  forbidAnywhere: [THEMES],
  skipRender: true,
});

// ColorPicker: every feature ships with it. Measured ~87.7 kB, of which ~76 kB is
// Base UI's popover, tabs, slider and input with their Lapis parts. The
// picker itself is ~12 kB, too little to load lazily. + ~12%.
cases.push({
  name: `color picker: import { ColorPicker } from "@ctrl-k/lapis-react"`,
  spec: "@ctrl-k/lapis-react",
  code: `export { ColorPicker } from "@ctrl-k/lapis-react"`,
  budget: 100_700,
  skipRender: true,
});

// Callout: measured ~66.5 kB, nearly all of it Base UI's popover with
// floating-ui, cn and Button, which an app with a Popover has already. + 20%.
cases.push({
  name: `callout: import { Callout } from "@ctrl-k/lapis-react"`,
  spec: "@ctrl-k/lapis-react",
  code: `export { Callout, CalloutActions, CalloutBeacon, CalloutClose, CalloutDescription } from "@ctrl-k/lapis-react"`,
  budget: 81_700,
  skipRender: true,
});

// LogViewer: the viewer, TanStack Virtual, the store client and mirror,
// and Button. Everything else loads on demand, and the module check keeps it
// out of the entry chunk and its static imports (lazy chunks are listed):
// the engine core (log-engine, detectors, search) loads in the worker or by
// import(); Pretext and the word-wrap glue on first word wrap; the JSON and
// logfmt parsers for structured logs; the problems popover, shortcuts dialog
// and narrow-toolbar "More log tools" menu (with Base UI popover/dialog/menu
// and floating-ui) on first open, preloaded on pointerenter/focus of their
// buttons. Toggles are plain aria-pressed buttons, so no Base UI toggle or
// toggle group either.
// Measured ~67.8 kB: the viewer ~23 kB, TanStack virtual-core ~13 kB, cn
// ~10 kB, store/mirror/tokenizer ~8 kB, Button ~4 kB. + 20%.
const LOG_VIEWER_BUDGET = 83_300;
cases.push({
  name: `log viewer: import { LogViewer, useLogStore } from "@ctrl-k/lapis-react"`,
  spec: "@ctrl-k/lapis-react",
  code: `export { LogViewer, useLogStore } from "@ctrl-k/lapis-react"`,
  budget: LOG_VIEWER_BUDGET,
  forbidModules: [
    [/@chenglou[\\/]pretext/, "@chenglou/pretext"],
    [/lib[\\/]log-engine\.js$/, "log-engine.js core"],
    [/lib[\\/]log-detect\.js$/, "log-detect.js"],
    [/lib[\\/]log-search\.js$/, "log-search.js"],
    [/lib[\\/]log-json\.js$/, "log-json.js (structured parsers)"],
    [/lib[\\/]log-wrap-word\.js$/, "log-wrap-word.js (word wrap)"],
    [/lib[\\/]log-viewer-problems\.js$/, "log-viewer-problems.js"],
    [/lib[\\/]log-viewer-shortcuts\.js$/, "log-viewer-shortcuts.js"],
    [/lib[\\/]log-viewer-menu\.js$/, "log-viewer-menu.js (narrow toolbar menu)"],
    [/components[\\/]dropdown-menu\.js$/, "dropdown-menu.js"],
    [/lib[\\/]log-shortcuts\.js$/, "log-shortcuts.js (shortcuts table)"],
    [/@base-ui[\\/]react[\\/](dialog|popover|menu|toggle|toggle-group|input)[\\/]/, "Base UI dialog/popover/menu/toggle/input"],
    FLOATING_UI,
  ],
  skipRender: true,
});

// Data-first charts: each brings Recharts' core (store, d3, axes), its own
// marks and the shared frame (Button, Empty, Skeleton), and none of the other
// charts. The last case shows what more charts add.
// Measured ~148.7 kB (bar), ~147.1 kB (line), ~146.1 kB (area), ~139.1 kB
// (donut) and ~161.4 kB (all four), + 20%.
const CHART_MODULES = {
  bar: [
    [/components[\\/]bar-chart\.js$/, "bar-chart.js"],
    [/recharts[\\/]es6[\\/](chart[\\/]BarChart|cartesian[\\/]Bar)\.js$/, "recharts bar"],
  ],
  line: [
    [/components[\\/]line-chart\.js$/, "line-chart.js"],
    [/recharts[\\/]es6[\\/](chart[\\/]LineChart|cartesian[\\/]Line)\.js$/, "recharts line"],
  ],
  area: [
    [/components[\\/]area-chart\.js$/, "area-chart.js"],
    [/recharts[\\/]es6[\\/](chart[\\/]AreaChart|cartesian[\\/]Area)\.js$/, "recharts area"],
  ],
  donut: [
    [/components[\\/]donut-chart\.js$/, "donut-chart.js"],
    [/recharts[\\/]es6[\\/](chart[\\/]PieChart|polar[\\/]Pie)\.js$/, "recharts pie"],
  ],
};
const chartCase = (name, code, budget, own) => ({
  name,
  spec: "@ctrl-k/lapis-react",
  code,
  budget,
  allow: ["recharts"],
  forbidModules: Object.entries(CHART_MODULES)
    .filter(([kind]) => !own.includes(kind))
    .flatMap(([, modules]) => modules),
  skipRender: true,
});
cases.push(
  ...[
    ["bar", "BarChart", 182_700],
    ["line", "LineChart", 180_700],
    ["area", "AreaChart", 179_500],
    ["donut", "DonutChart", 170_900],
  ].map(([kind, name, budget]) =>
    chartCase(
      `${kind} chart: import { ${name} } from "@ctrl-k/lapis-react"`,
      `export { ${name} } from "@ctrl-k/lapis-react"`,
      budget,
      [kind],
    ),
  ),
  chartCase(
    `all four charts from "@ctrl-k/lapis-react"`,
    `export { AreaChart, BarChart, DonutChart, LineChart } from "@ctrl-k/lapis-react"`,
    198_300,
    ["bar", "line", "area", "donut"],
  ),
);

// Specifier -> file it must resolve to (relative to the repo's packages/ dir).
const resolutions = [
  ["@ctrl-k/lapis-react", "react/dist/index.js"],
  ["@ctrl-k/lapis-react/button", "react/dist/components/button.js"],
  ["@ctrl-k/lapis-react/form", "react/dist/components/form.js"],
  ["@ctrl-k/lapis-react/components/button", "react/dist/components/button.js"],
  ["@ctrl-k/lapis-react/lib/utils", "react/dist/lib/utils.js"],
  ["@ctrl-k/lapis-react/theme-script", "react/dist/components/theme-script.js"],
  ["@ctrl-k/lapis-react/globals.css", "react/src/styles/globals.css"],
  ...(metaBuilt
    ? [
        ["@ctrl-k/lapis", "lapis/dist/index.js"],
        ["@ctrl-k/lapis/button", "lapis/dist/components/button.js"],
        ["@ctrl-k/lapis/form", "lapis/dist/components/form.js"],
        ["@ctrl-k/lapis/theme-provider", "lapis/dist/components/theme-provider.js"],
        ["@ctrl-k/lapis/globals.css", "lapis/src/globals.css"],
      ]
    : []),
];

// Strings that only exist in code that a Button-only import must not include.
const forbidden = [
  [/cmdk-/, "cmdk"],
  [/recharts/, "recharts"],
  [/"dialog-(content|overlay|popup|portal)"/, "dialog component"],
  [/"command-(input|list|item|group)"/, "command component"],
  [/markdown-image-placeholder/, "markdown"],
  [/"toggle-group"/, "toggle group"],
];
// Only checked where a case asks for it (Button-only cases include Button).
const optIn = [[/"button"/, "button"]];

if (!existsSync(`${dist}index.js`)) {
  console.error("dist/ not found; run `pnpm --filter @ctrl-k/lapis-react build` first.");
  process.exit(1);
}

await rm(workDir, { recursive: true, force: true });
await mkdir(`${workDir}node_modules/@ctrl-k`, { recursive: true });
await writeFile(`${workDir}package.json`, `{ "type": "module", "private": true }\n`);
await symlink(pkgDir, `${workDir}node_modules/@ctrl-k/lapis-react`, "dir");
if (metaBuilt) await symlink(metaDir, `${workDir}node_modules/@ctrl-k/lapis`, "dir");
for (const dep of ["react", "react-dom"]) {
  await symlink(`${pkgDir}node_modules/${dep}`, `${workDir}node_modules/${dep}`, "dir");
}

let failed = false;
try {
  // 1. Node resolves each public specifier through the exports maps.
  const packagesDir = fileURLToPath(new URL("../../", import.meta.url));
  const probe = `${workDir}resolve.mjs`;
  await writeFile(
    probe,
    `import { realpathSync } from "node:fs";\nimport { fileURLToPath } from "node:url";\n` +
      `for (const s of process.argv.slice(2)) console.log(realpathSync(fileURLToPath(import.meta.resolve(s))));\n`,
  );
  const resolved = execFileSync(process.execPath, [probe, ...resolutions.map(([s]) => s)], {
    cwd: workDir,
    encoding: "utf8",
  }).trim().split("\n");
  for (const [i, [spec, expected]] of resolutions.entries()) {
    const ok = resolved[i] === realpathSync(`${packagesDir}${expected}`);
    if (!ok) failed = true;
    console.log(`${ok ? "ok  " : "FAIL"}  resolve ${spec} -> ${resolved[i].slice(packagesDir.length)}`);
  }

  // 2. No specifier reaches the chart internals.
  const internals = readdirSync(`${dist}lib/chart`).filter((file) => file.endsWith(".js"));
  if (!internals.includes("plot.js")) throw new Error("dist/lib/chart/plot.js not found: update the check to where the chart internals are.");
  const reach = `${workDir}reach.mjs`;
  await writeFile(
    reach,
    `import { existsSync } from "node:fs";\nimport { fileURLToPath } from "node:url";\n` +
      `for (const s of process.argv.slice(2)) {\n` +
      `  try { if (existsSync(fileURLToPath(import.meta.resolve(s)))) console.log(s); } catch {}\n` +
      `}\n`,
  );
  const hidden = internals.flatMap((file) =>
    [file, file.replace(/\.js$/, "")].flatMap((name) => [
      `@ctrl-k/lapis-react/lib/chart/${name}`,
      `@ctrl-k/lapis-react/dist/lib/chart/${name}`,
      `@ctrl-k/lapis/lib/chart/${name}`,
    ]),
  );
  const reached = execFileSync(process.execPath, [reach, ...hidden], { cwd: workDir, encoding: "utf8" }).trim();
  if (reached) failed = true;
  console.log(reached ? `FAIL  chart internals can be imported: ${reached.replaceAll("\n", ", ")}` : "ok    chart internals can't be imported");

  // 3. The declarations an app sees never lead to Recharts, not even in a comment.
  const leaks = [];
  const seen = new Map(
    ["index", ...["bar", "line", "area", "donut"].map((kind) => `components/${kind}-chart`)].map((name) => [`${dist}${name}.d.ts`, []]),
  );
  for (const [file, importers] of seen) {
    const source = readFileSync(file, "utf8");
    const path = [...importers, relative(dist, file)];
    if (/recharts/i.test(source)) leaks.push(`${path.join(" > ")} mentions Recharts`);
    for (const [, spec] of source.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/g)) {
      const own = /^@ctrl-k\/lapis-react\/(.+)$/.exec(spec)?.[1];
      if (own?.startsWith("lib/chart/")) leaks.push(`${path.join(" > ")} imports ${spec}, which apps can't resolve`);
      if (!own && !spec.startsWith(".")) continue;
      const target = `${own ? `${dist}${own}` : join(dirname(file), spec)}.d.ts`;
      if (!seen.has(target)) seen.set(target, path);
    }
  }
  if (leaks.length) failed = true;
  console.log(leaks.length ? `FAIL  public types:\n      ${leaks.join("\n      ")}` : `ok    ${seen.size} public declaration files don't mention Recharts`);

  // 4. Node imports Button from each JS entry and renders it.
  const render = `${workDir}render.mjs`;
  await writeFile(
    render,
    `import { createElement } from "react";\nimport { renderToStaticMarkup } from "react-dom/server";\n` +
      `for (const s of process.argv.slice(2)) {\n` +
      `  const { Button } = await import(s);\n` +
      `  const html = renderToStaticMarkup(createElement(Button, null, "Save"));\n` +
      `  if (!/^<button[^>]*data-slot="button"[^>]*>Save<\\/button>$/.test(html)) throw new Error(s + " rendered " + html);\n` +
      `  console.log("ok    render <Button> from " + s);\n` +
      `}\n`,
  );
  try {
    process.stdout.write(
      execFileSync(process.execPath, [render, ...cases.filter((c) => !c.optional && !c.skipRender).map((c) => c.spec)], {
        cwd: workDir,
        encoding: "utf8",
      }),
    );
  } catch (error) {
    failed = true;
    console.log(`FAIL  render: ${error.stderr || error.message}`);
  }

  // 5. Bundle each case and check size and leaks.
  for (const [i, c] of cases.entries()) {
    if (c.optional) {
      console.log(`skip  ${c.name} (packages/lapis not built)`);
      continue;
    }
    const entry = `${workDir}entry-${i}.js`;
    await writeFile(entry, `${c.code}\n`);
    const result = await build({
      configFile: false,
      logLevel: "silent",
      root: workDir,
      // No aliases: specifiers resolve through node_modules/@ctrl-k/* and the
      // packages' `exports`, exactly as a published consumer would see them.
      // package.json `sideEffects` still applies.
      build: {
        write: false,
        minify: true,
        sourcemap: false,
        lib: { entry, formats: ["es"], fileName: "out" },
        rolldownOptions: {
          external: (id) => /^react(-dom)?($|\/)/.test(id),
          // With React external, Rolldown puts its CommonJS helper in the lazy
          // tooltip chunk, and Markdown, whose style-to-js needs the helper, then
          // loads that chunk up front. An app bundles React, and the helper gets a
          // chunk of its own. A chunk for style-to-js has the same effect here.
          output: { codeSplitting: { groups: [{ name: "style-to-js", test: /[\\/]style-to-js[\\/]/ }] } },
        },
      },
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output);
    const chunks = outputs.filter((o) => o.type === "chunk");
    // Entry chunks plus everything they import statically.
    const byName = new Map(chunks.map((o) => [o.fileName, o]));
    const counted = [];
    const queue = chunks.filter((o) => o.isEntry);
    while (queue.length) {
      const o = queue.pop();
      if (counted.includes(o)) continue;
      counted.push(o);
      for (const f of o.imports ?? []) if (byName.has(f)) queue.push(byName.get(f));
    }
    if (process.env.BUNDLE_DEBUG) {
      const sizes = counted.flatMap((o) => Object.entries(o.modules ?? {}).map(([id, m]) => [m.renderedLength, id]));
      sizes.sort((a, b) => b[0] - a[0]);
      for (const [n, id] of sizes.slice(0, 40)) console.log(String(n).padStart(8), id.replace(/.*node_modules\//, ""));
    }
    const code = counted.map((o) => o.code).join("\n");
    const moduleHits = (c.forbidModules ?? [])
      .filter(([re]) => counted.some((o) => (o.moduleIds ?? Object.keys(o.modules ?? {})).some((id) => re.test(id))))
      .map(([, label]) => label);
    const rendered = chunks.flatMap((o) => Object.entries(o.modules ?? {}));
    for (const [re, label, data] of c.forbidAnywhere ?? []) {
      const [id] = rendered.find(([id, m]) => re.test(id) && data.test(m.code ?? "")) ?? [];
      if (id) moduleHits.push(`${label}, in a lazy chunk or up front (${id.replace(/.*node_modules\//, "")})`);
    }
    const lazy = chunks
      .filter((o) => !counted.includes(o))
      .map((o) => `${o.fileName} ${(gzipSync(o.code, { level: 9 }).length / 1024).toFixed(2)} kB min+gz`);
    const min = Buffer.byteLength(code);
    const gz = gzipSync(code, { level: 9 }).length;
    const hits = [...forbidden, ...optIn.filter(([, label]) => c.forbid?.includes(label))]
      .filter(([re, label]) => !c.allow?.includes(label) && re.test(code))
      .map(([, label]) => label)
      .concat(moduleHits);
    let scriptProblem = "";
    if (c.script) {
      // Import the minified consumer bundle and compare its script with the
      // dist build's and with the hash the theming guide publishes.
      const file = `${workDir}script-${i}.mjs`;
      await writeFile(file, code);
      const fromMin = (await import(file)).themeScript;
      const fromDist = (await import(`${dist}components/theme-script.js`)).themeScript;
      const hash = `sha256-${createHash("sha256").update(fromMin).digest("base64")}`;
      if (fromMin !== fromDist) scriptProblem = "minified themeScript differs from dist";
      else if (hash !== publishedHash) scriptProblem = `themeScript hash ${hash}, docs publish ${publishedHash}`;
    }
    const overBudget = c.budget > 0 && gz > c.budget;
    const ok = hits.length === 0 && !overBudget && !scriptProblem;
    if (!ok) failed = true;
    console.log(
      `${ok ? "ok  " : "FAIL"}  ${c.name}\n      ${(min / 1024).toFixed(2)} kB min, ${(gz / 1024).toFixed(2)} kB min+gz` +
        (c.budget ? ` (budget ${(c.budget / 1024).toFixed(2)} kB)` : "") +
        (hits.length ? `\n      pulled in: ${hits.join(", ")}` : "") +
        (lazy.length ? `\n      lazy chunks: ${lazy.join("; ")}` : "") +
        (overBudget ? "\n      over budget" : "") +
        (scriptProblem ? `\n      ${scriptProblem}` : c.script ? "\n      themeScript survives minification, hash matches the docs" : ""),
    );
  }
} finally {
  await rm(workDir, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
