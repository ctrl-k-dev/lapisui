import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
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

export default defineConfig({
  plugins: [react()],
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
