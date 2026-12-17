import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };

// Tailwind classes are compiled by the consuming app, so this build only
// emits JS. Every runtime dependency stays external, and each source module
// becomes its own output file (dist/ mirrors src/) so consumers' bundlers can
// tree-shake per component.
const deps = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];
const isExternal = (id: string) =>
  !id.startsWith("@ctrl-k/lapis-react/") &&
  (/^@ctrl-k\//.test(id) ||
    /^react(-dom)?($|\/)/.test(id) ||
    deps.some((d) => id === d || id.startsWith(`${d}/`)));

const srcDir = fileURLToPath(new URL("./src/", import.meta.url));

// Every public module is an entry (not just the barrel) so each
// `@ctrl-k/lapis-react/components/*` subpath exists in dist even if it is not
// re-exported from src/index.ts.
const entries = ["src/index.ts"];
for (const dir of ["components", "lib", "hooks"]) {
  for (const file of readdirSync(`${srcDir}${dir}`, { withFileTypes: true })) {
    if (file.isFile() && /\.tsx?$/.test(file.name) && !/\.test\./.test(file.name)) {
      entries.push(`src/${dir}/${file.name}`);
    }
  }
}

// `new Worker(new URL("./x.worker.js", import.meta.url))` must reach dist
// verbatim, so the consumer's bundler (Vite, webpack, Rspack, Parcel) finds
// the pattern and bundles the worker itself. Left alone, Vite would bundle the
// worker here into an absolute `/assets/...` URL marked `@vite-ignore`, which
// breaks in every consumer. So the URL is hidden behind a placeholder call
// before Vite's worker plugin runs and restored after rendering. The worker
// file is an ordinary entry (it sits flat in lib/), so it is emitted as
// dist/lib/x.worker.js with its imports rewritten to sibling modules.
const workerUrl = /new URL\(\s*(["'])(\.\/[\w.-]+\.worker\.js)\1\s*,\s*import\.meta\.url\s*\)/g;
const placeholder = /__lapisWorkerUrl\("(\.\/[\w.-]+\.worker\.js)"\)/g;
const keepWorkerUrls = (): Plugin => ({
  name: "lapis-keep-worker-urls",
  enforce: "pre",
  transform(code, id) {
    if (!id.startsWith(srcDir) || !code.includes(".worker.js")) return null;
    const out = code.replace(workerUrl, (_m, _q, file: string) => `__lapisWorkerUrl("${file}")`);
    return out === code ? null : { code: out, map: null };
  },
  renderChunk(code) {
    if (!code.includes("__lapisWorkerUrl(")) return null;
    return { code: code.replace(placeholder, 'new URL("$1", import.meta.url)'), map: null };
  },
});

export default defineConfig({
  plugins: [react(), keepWorkerUrls()],
  resolve: {
    // Internal `@ctrl-k/lapis-react/*` imports resolve to source, so the
    // build rewrites them to relative paths between output modules.
    alias: [{ find: /^@ctrl-k\/lapis-react\//, replacement: srcDir }],
  },
  build: {
    lib: { entry: entries, formats: ["es"] },
    minify: false,
    sourcemap: true,
    rolldownOptions: {
      external: isExternal,
      output: {
        preserveModules: true,
        preserveModulesRoot: "src",
        entryFileNames: "[name].js",
      },
    },
  },
});
