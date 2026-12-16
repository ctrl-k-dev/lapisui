// Bundles tiny consumer entries against the built dist (run `pnpm build`
// first) and checks that tree shaking works: importing Button from the barrel
// must not drag in cmdk, recharts, dialog or command code, and must stay
// within the size budget.
//
// The consumer is a scratch dir whose node_modules links to the workspace
// packages, so every specifier goes through the real package.json `exports`
// maps. Before bundling, Node resolves each public subpath and server-renders
// a Button from it.
//
//   pnpm --filter @ctrl-k/lapis-react size
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const pkgDir = fileURLToPath(new URL("..", import.meta.url));
const dist = `${pkgDir}dist/`;
const metaDir = fileURLToPath(new URL("../../lapis/", import.meta.url));
const metaBuilt = existsSync(`${metaDir}dist/components/button.js`);
const workDir = `${pkgDir}.bundle-check/`;

// Budget (min+gzip bytes), shared by every case: measured ~17.6 kB (almost
// all Base UI button internals) + 20%. Raise deliberately.
const budget = 21_100;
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
  optional: meta && !metaBuilt,
}));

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

// Markdown has its own budget: measured ~80 kB, of which ~52 kB is
// react-markdown + remark-gfm, + 20%. The `forbidden` check also guards that
// the Button cases above never pull it in.
cases.push({
  name: `markdown: import { Markdown } from "@ctrl-k/lapis-react/markdown"`,
  spec: "@ctrl-k/lapis-react/markdown",
  code: `export { Markdown } from "@ctrl-k/lapis-react/markdown"`,
  budget: 98_200,
  allow: ["markdown"],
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
  [/markdown-code-block/, "markdown"],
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

  // 2. Node imports Button from each JS entry and renders it.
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

  // 3. Bundle each case and check size and leaks.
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
        },
      },
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => r.output);
    const code = outputs.filter((o) => o.type === "chunk").map((o) => o.code).join("\n");
    const min = Buffer.byteLength(code);
    const gz = gzipSync(code, { level: 9 }).length;
    const hits = [...forbidden, ...optIn.filter(([, label]) => c.forbid?.includes(label))]
      .filter(([re, label]) => !c.allow?.includes(label) && re.test(code))
      .map(([, label]) => label);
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
        (overBudget ? "\n      over budget" : "") +
        (scriptProblem ? `\n      ${scriptProblem}` : c.script ? "\n      themeScript survives minification, hash matches the docs" : ""),
    );
  }
} finally {
  await rm(workDir, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
