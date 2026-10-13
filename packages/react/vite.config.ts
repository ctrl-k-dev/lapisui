import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import pkg from "./package.json" with { type: "json" };

// Tailwind classes are compiled by the consuming app, so this build only
// bundles JS. Every runtime dependency stays external.
const deps = [
  ...Object.keys(pkg.dependencies ?? {}),
  ...Object.keys(pkg.peerDependencies ?? {}),
];
const isExternal = (id: string) =>
  !id.startsWith("@ctrl-k/lapis-react/") &&
  (/^@ctrl-k\//.test(id) || deps.some((d) => id === d || id.startsWith(`${d}/`)));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@ctrl-k\/lapis-react\//,
        replacement: fileURLToPath(new URL("./src/", import.meta.url)),
      },
    ],
  },
  build: {
    lib: { entry: "src/index.ts", formats: ["es"], fileName: "index" },
    rolldownOptions: {
      external: isExternal,
    },
  },
});
