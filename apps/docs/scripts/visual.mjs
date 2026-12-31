#!/usr/bin/env node
/**
 * Runs the screenshot tests (`@visual`) with Chromium inside the Playwright
 * Linux container, so a Mac renders the same pixels as Linux and CI. Only the
 * browser is in the container: Playwright and the docs server run on this
 * machine, so baselines are read from and written to this checkout.
 *
 *   node scripts/visual.mjs [--update] [playwright args, e.g. -g button]
 *
 * `--update` rewrites the baselines that no longer match and adds missing ones.
 *
 * Needs a running finch, docker or podman (set CONTAINER_RUNTIME to choose).
 * With CI set it starts no container: visual.yml already runs in that image.
 */
import { spawn, spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const docs = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2).filter((arg) => arg !== "--update");
if (args.length < process.argv.length - 2) args.push("--update-snapshots=changed");

function fail(message) {
  console.error(`visual: ${message}`);
  process.exit(1);
}

function run(command, commandArgs, env) {
  return new Promise((resolve) => {
    const child = spawn(command, commandArgs, { cwd: docs, stdio: "inherit", env: { ...process.env, ...env } });
    child.on("error", (error) => fail(`could not run ${command}: ${error.message}`));
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

// VISUAL makes playwright.config.ts select the @visual tests, and only those.
const runTests = (env) =>
  run("pnpm", ["exec", "playwright", "test", "--project=chromium", ...args], { VISUAL: "1", ...env });

if (process.env.CI) process.exit(await runTests());

function findRuntime() {
  const candidates = process.env.CONTAINER_RUNTIME ? [process.env.CONTAINER_RUNTIME] : ["finch", "docker", "podman"];
  const found = candidates.find((name) => spawnSync(name, ["info"], { stdio: "ignore" }).status === 0);
  if (!found) fail(`needs a running container runtime (tried ${candidates.join(", ")}). For Finch: finch vm start`);
  return found;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/** The installed playwright-core: the container runs this copy, so client and server always match. */
function playwrightCore() {
  let from = `${docs}package.json`;
  for (const name of ["@playwright/test", "playwright", "playwright-core"]) {
    from = realpathSync(createRequire(from).resolve(`${name}/package.json`));
  }
  return { dir: dirname(from), version: JSON.parse(readFileSync(from, "utf8")).version };
}

const runtime = findRuntime();
const core = playwrightCore();

// The docs build reads the built workspace packages.
const built = await run("pnpm", ["--filter", "@ctrl-k/lapis-docs^...", "build"]);
if (built !== 0) process.exit(built);

const [browserPort, docsPort] = [await freePort(), await freePort()];
const container = `lapis-visual-${process.pid}`;
process.on("exit", () => spawnSync(runtime, ["rm", "-f", container], { stdio: "ignore" }));
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(1));

const started = await run(runtime, [
  "run", "-d", "--init", "--ipc=host",
  "--name", container,
  "-p", `127.0.0.1:${browserPort}:3000`,
  "-v", `${core.dir}:/playwright-core:ro`,
  `mcr.microsoft.com/playwright:v${core.version}-noble`,
  "node", "/playwright-core/cli.js", "run-server", "--port", "3000", "--host", "0.0.0.0",
]);
if (started !== 0) fail(`${runtime} could not start the Playwright container.`);

const deadline = Date.now() + 30_000;
while (!(await fetch(`http://127.0.0.1:${browserPort}/`).then((r) => r.ok, () => false))) {
  if (Date.now() > deadline) {
    spawnSync(runtime, ["logs", container], { stdio: "inherit" });
    fail("the browser server in the container did not start.");
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
}

process.exit(await runTests({ VISUAL_BROWSER: `ws://127.0.0.1:${browserPort}/`, VISUAL_DOCS_PORT: String(docsPort) }));
