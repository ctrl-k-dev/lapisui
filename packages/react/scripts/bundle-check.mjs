// Bundles tiny consumer entries against the built dist (run `pnpm build`
// first) and checks that tree shaking works: importing Button from the barrel
// must not drag in cmdk, recharts, dialog or command code, and must stay
// within the size budget.
//
//   pnpm --filter @ctrl-k/lapis-react size
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const pkgDir = fileURLToPath(new URL("..", import.meta.url));
const dist = `${pkgDir}dist/`;
const metaDist = fileURLToPath(new URL("../../lapis/dist/index.js", import.meta.url));
const workDir = `${pkgDir}.bundle-check/`;

// Budgets (min+gzip bytes): measured ~17.6 kB (almost all Base UI button
// internals) + 20%. Raise deliberately.
const cases = [
  {
    name: "barrel: import { Button } from \"@ctrl-k/lapis-react\"",
    code: `export { Button } from "@ctrl-k/lapis-react"`,
    budget: 21_100,
  },
  {
    name: "subpath: import { Button } from \"@ctrl-k/lapis-react/components/button\"",
    code: `export { Button } from "@ctrl-k/lapis-react/components/button"`,
    budget: 21_100,
  },
  {
    name: "meta: import { Button } from \"@ctrl-k/lapis\"",
    code: `export { Button } from "@ctrl-k/lapis"`,
    budget: 21_100,
    optional: !existsSync(metaDist),
  },
];

// Strings that only exist in code that a Button-only import must not include.
const forbidden = [
  [/cmdk-/, "cmdk"],
  [/recharts/, "recharts"],
  [/"dialog-(content|overlay|popup|portal)"/, "dialog component"],
  [/"command-(input|list|item|group)"/, "command component"],
];

if (!existsSync(`${dist}index.js`)) {
  console.error("dist/ not found; run `pnpm --filter @ctrl-k/lapis-react build` first.");
  process.exit(1);
}

await rm(workDir, { recursive: true, force: true });
await mkdir(workDir, { recursive: true });

let failed = false;
try {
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
      resolve: {
        // Point at the built output, exactly as a published consumer would see
        // it. package.json `sideEffects` still applies: rolldown reads the
        // nearest package.json of each resolved file.
        alias: [
          { find: /^@ctrl-k\/lapis-react$/, replacement: `${dist}index.js` },
          { find: /^@ctrl-k\/lapis-react\/(components|lib|hooks)\/(.*)$/, replacement: `${dist}$1/$2.js` },
          { find: /^@ctrl-k\/lapis$/, replacement: metaDist },
        ],
      },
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
    const hits = forbidden.filter(([re]) => re.test(code)).map(([, label]) => label);
    const overBudget = c.budget > 0 && gz > c.budget;
    const ok = hits.length === 0 && !overBudget;
    if (!ok) failed = true;
    console.log(
      `${ok ? "ok  " : "FAIL"}  ${c.name}\n      ${(min / 1024).toFixed(2)} kB min, ${(gz / 1024).toFixed(2)} kB min+gz` +
        (c.budget ? ` (budget ${(c.budget / 1024).toFixed(2)} kB)` : "") +
        (hits.length ? `\n      pulled in: ${hits.join(", ")}` : "") +
        (overBudget ? "\n      over budget" : ""),
    );
  }
} finally {
  await rm(workDir, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
