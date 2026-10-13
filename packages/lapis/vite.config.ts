import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Thin re-export layer over @ctrl-k/lapis-react (always external). Each
// generated src/components/<name>.ts (see scripts/generate-entries.mjs) is its
// own entry, and preserveModules keeps dist/ mirroring src/, so
// `@ctrl-k/lapis/<name>` resolves to dist/components/<name>.js.
const srcDir = fileURLToPath(new URL("./src/", import.meta.url));
const entries = ["src/index.ts"];
for (const file of readdirSync(`${srcDir}components`, { withFileTypes: true, recursive: true })) {
  if (file.isFile() && file.name.endsWith(".ts")) {
    const dir = file.parentPath.slice(srcDir.length).replace(/\/$/, "");
    entries.push(`src/${dir}/${file.name}`);
  }
}

export default defineConfig({
  build: {
    lib: { entry: entries, formats: ["es"] },
    minify: false,
    rolldownOptions: {
      external: [/^react($|\/)/, /^react-dom($|\/)/, /^@ctrl-k\//],
      output: {
        preserveModules: true,
        preserveModulesRoot: "src",
        entryFileNames: "[name].js",
      },
    },
  },
});
