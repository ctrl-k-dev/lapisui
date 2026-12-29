// Packs the packages, installs the tarballs into a scratch Next.js app outside
// the workspace, builds it with webpack and with Turbopack, and checks the
// first-load JS that `Button` adds to a page (run `pnpm build` first).
//
// Tree shaking of the root barrel depends on the bundler. bundle-check.mjs in
// packages/react covers Vite; this covers Next.js, where a Server Component
// built with webpack that imports from the root ships almost the whole library.
// That case is only reported. Everything else has a budget.
//
//   pnpm --filter @ctrl-k/lapis size:next
import { spawn } from "node:child_process";
import { existsSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const NEXT_VERSION = "16.5.3";

// `next build` can hang instead of failing, so every command gets a time limit.
const PACK_TIMEOUT = 60_000;
const INSTALL_TIMEOUT = 5 * 60_000;
const BUILD_TIMEOUT = 4 * 60_000;

// Budgets: gzipped bytes (kB = 1000 bytes) a page may add over the empty page,
// measured + 20%, one per kind of page, from the larger of the two bundlers.
// A Server Component sends only Base UI's button to the browser: ~4.6 kB with
// webpack, ~3.0 kB with Turbopack. Raise deliberately.
const SERVER_BUDGET = 5_500;
// A client page also ships Lapis's Button and its class name helpers: ~16.7 kB
// with webpack, ~15.0 kB with Turbopack.
const CLIENT_BUDGET = 20_000;
// The root import in a Server Component adds ~496 kB with webpack. Under a
// fifth of that, Next.js has probably fixed it, and the output says so.
const ROOT_FIXED_BELOW = 100_000;

const EMPTY = "empty";
const pages = [
  {
    route: EMPTY,
    name: "empty page",
    code: `export default function Page() {\n  return <p>Empty</p>\n}\n`,
  },
  {
    route: "server-direct",
    name: `Server Component, "@ctrl-k/lapis/button"`,
    budget: SERVER_BUDGET,
    code: `import { Button } from "@ctrl-k/lapis/button"\n\nexport default function Page() {\n  return <Button>Save</Button>\n}\n`,
  },
  {
    route: "client-root",
    name: `"use client" page, "@ctrl-k/lapis"`,
    budget: CLIENT_BUDGET,
    code: `"use client"\n\nimport { Button } from "@ctrl-k/lapis"\n\nexport default function Page() {\n  return <Button onClick={() => {}}>Save</Button>\n}\n`,
  },
  {
    route: "server-root",
    name: `Server Component, "@ctrl-k/lapis"`,
    budget: SERVER_BUDGET,
    code: `import { Button } from "@ctrl-k/lapis"\n\nexport default function Page() {\n  return <Button>Save</Button>\n}\n`,
    reportOnly: "webpack",
  },
];

const packagesDir = fileURLToPath(new URL("../../", import.meta.url));
const packed = ["tokens", "fonts", "react", "lapis"];
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;

for (const pkg of ["react", "lapis"]) {
  if (!existsSync(`${packagesDir}${pkg}/dist/index.js`)) {
    console.error(`packages/${pkg}/dist not found; run \`pnpm build\` first.`);
    process.exit(1);
  }
}

// pnpm's npm_* variables would reconfigure the npm that installs the app.
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^npm_/i.test(key))),
  NEXT_TELEMETRY_DISABLED: "1",
  NODE_ENV: "production",
};

/** Runs a command quietly. Rejects with its output if it fails or runs out of time. */
function run(command, args, { cwd, timeout }) {
  return new Promise((resolve, reject) => {
    // Its own process group, so that a timeout also stops Next's workers.
    const child = spawn(command, args, { cwd, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (data) => (output += data));
    child.stderr.on("data", (data) => (output += data));
    const stop = () => {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        // Already gone.
      }
    };
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      stop();
    }, timeout);
    process.prependOnceListener("exit", stop);
    const done = (problem) => {
      clearTimeout(timer);
      process.off("exit", stop);
      if (problem) reject(new Error(`\`${[command, ...args].join(" ")}\` ${problem}\n${output.trim()}`));
      else resolve(output);
    };
    child.on("error", (error) => done(`did not start: ${error.message}`));
    child.on("close", (code) => {
      if (timedOut) done(`was stopped after ${timeout / 1000} s`);
      else done(code === 0 ? "" : `exited with ${code}`);
    });
  });
}
for (const [signal, code] of [["SIGINT", 130], ["SIGTERM", 143]]) process.once(signal, () => process.exit(code));

/** Gzipped JS that a prerendered page loads, from the script URLs in its HTML. */
function firstLoad(distDir, route) {
  const html = readFileSync(`${distDir}/server/app/${route}.html`, "utf8");
  if (route !== EMPTY && !html.includes(`data-slot="button"`)) throw new Error(`/${route} did not render the Button`);
  const files = [...new Set([...html.matchAll(/\/_next\/(static\/[^"'\\ ?]+?\.js)/g)].map((match) => match[1]))];
  if (files.length === 0) throw new Error(`no scripts found in the HTML of /${route}`);
  const chunks = files.map((file) => readFileSync(`${distDir}/${file}`));
  return {
    size: chunks.reduce((sum, chunk) => sum + gzipSync(chunk, { level: 9 }).length, 0),
    recharts: chunks.some((chunk) => /recharts/.test(chunk)),
  };
}

const appDir = realpathSync(await mkdtemp(`${tmpdir()}/lapis-next-check-`));
// On exit, so that Ctrl+C cleans up too.
process.once("exit", () => rmSync(appDir, { recursive: true, force: true }));

// 1. Pack, as the release workflow does.
const tarballs = {};
for (const pkg of packed) {
  await run("pnpm", ["pack", "--out", `${appDir}/tarballs/${pkg}.tgz`], {
    cwd: `${packagesDir}${pkg}`,
    timeout: PACK_TIMEOUT,
  });
  tarballs[readJson(`${packagesDir}${pkg}/package.json`).name] = `file:tarballs/${pkg}.tgz`;
}

// 2. Install. Our dependencies are held at the versions in the workspace
// lockfile, so an upstream release cannot change the sizes.
const installed = (name) => readJson(`${packagesDir}react/node_modules/${name}/package.json`).version;
const thirdParty = Object.keys(readJson(`${packagesDir}react/package.json`).dependencies).filter(
  (name) => !(name in tarballs),
);
await writeFile(
  `${appDir}/package.json`,
  JSON.stringify({
    private: true,
    dependencies: {
      ...tarballs,
      next: NEXT_VERSION,
      react: installed("react"),
      "react-dom": installed("react-dom"),
      tailwindcss: installed("tailwindcss"),
    },
    overrides: Object.fromEntries(thirdParty.map((name) => [name, installed(name)])),
  }),
);
await writeFile(
  `${appDir}/next.config.mjs`,
  `export default { distDir: process.env.DIST_DIR, turbopack: { root: import.meta.dirname } }\n`,
);
await mkdir(`${appDir}/app`);
await writeFile(
  `${appDir}/app/layout.jsx`,
  `export default function Layout({ children }) {\n  return (\n    <html lang="en">\n      <body>{children}</body>\n    </html>\n  )\n}\n`,
);
for (const page of pages) {
  await mkdir(`${appDir}/app/${page.route}`);
  await writeFile(`${appDir}/app/${page.route}/page.jsx`, page.code);
}
await run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: appDir, timeout: INSTALL_TIMEOUT });

// 3. Build with each bundler and measure.
let failed = false;
for (const bundler of ["webpack", "turbopack"]) {
  console.log(`\nNext.js ${NEXT_VERSION}, ${bundler}: gzipped first-load JS`);
  const distDir = `.next-${bundler}`;
  env.DIST_DIR = distDir;
  try {
    await run("node_modules/.bin/next", ["build", `--${bundler}`], { cwd: appDir, timeout: BUILD_TIMEOUT });
    const empty = firstLoad(`${appDir}/${distDir}`, EMPTY).size;
    for (const page of pages) {
      const { size, recharts } = firstLoad(`${appDir}/${distDir}`, page.route);
      const added = size - empty;
      const reportOnly = page.reportOnly === bundler;
      const problems = [];
      if (!reportOnly && page.budget && added > page.budget) problems.push("over budget");
      if (recharts) problems.push("pulled in: recharts");
      const ok = problems.length === 0;
      if (!ok && !reportOnly) failed = true;
      console.log(
        `${reportOnly ? "info" : ok ? "ok  " : "FAIL"}  ${page.name}\n      ${kB(size)}` +
          (page.budget ? `, ${kB(added)} over the empty page` : "") +
          (reportOnly ? " (known Next.js problem, not checked)" : page.budget ? ` (budget ${kB(page.budget)})` : "") +
          (ok ? "" : `\n      ${problems.join(", ")}`),
      );
      if (reportOnly && added < ROOT_FIXED_BELOW) {
        const message =
          `Next.js ${NEXT_VERSION} no longer ships the whole library for a root import in a Server Component built with ${bundler}. ` +
          "Give this case a budget and drop the exception from the docs.";
        console.log(`\nNOTICE  ${message}`);
        if (process.env.GITHUB_ACTIONS) console.log(`::warning title=Next.js root import is small now::${message}`);
      }
    }
  } catch (error) {
    failed = true;
    console.log(`FAIL  ${error.message}`);
  }
}

process.exit(failed ? 1 : 0);
