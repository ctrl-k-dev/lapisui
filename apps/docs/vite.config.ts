import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * The playground runs code in `<iframe sandbox="allow-scripts">` at
 * /playground/frame. A sandboxed document has an opaque origin and sends
 * `Origin: null`, and module scripts, dynamic imports and fonts are CORS
 * requests, so the server must allow that origin. Vite's default allows only
 * localhost origins; production hosts need `Access-Control-Allow-Origin` on
 * static assets for the same reason.
 */
const cors = {
  origin: [/^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/, "null"],
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { cors },
  preview: { cors },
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
      // The whole barrel, used only by the playground frame's lazy scope.
      {
        find: /^@ctrl-k\/lapis-react$/,
        replacement: fileURLToPath(new URL("../../packages/react/src/index.ts", import.meta.url)),
      },
    ],
  },
});
