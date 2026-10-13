import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^@\//, replacement: fileURLToPath(new URL("./src/", import.meta.url)) },
      // Resolve the component library from source (fast HMR, no dist needed in
      // dev). Published consumers get the per-module dist build via `exports`.
      // Mirrors the `paths` mapping in tsconfig.json.
      {
        find: /^@ctrl-k\/lapis-react\/(components|lib|hooks)\//,
        replacement: fileURLToPath(new URL("../../packages/react/src/$1/", import.meta.url)),
      },
    ],
  },
});
