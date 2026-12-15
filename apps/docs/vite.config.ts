import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Source path (the config can't use the app's aliases). Apps import it from
// "@ctrl-k/lapis/theme-script".
import { themeScript } from "../../packages/react/src/components/theme-script.ts";

/**
 * The playground runs code in `<iframe sandbox="allow-scripts">` at
 * /playground/frame. A sandboxed document has an opaque origin and sends
 * `Origin: null`, and module scripts, dynamic imports and fonts are CORS
 * requests, so the server must allow that origin. Vite's default allows only
 * localhost origins.
 *
 * `server.cors` applies to `vite` (dev) only and `preview.cors` to `vite
 * preview`; neither ships with the build. A production host must send
 * `Access-Control-Allow-Origin: *` (or `null`) on `/assets/*` itself, as the
 * playground's security note says.
 */
const cors = {
  origin: [/^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/, "null"],
};

/**
 * Puts the Lapis pre-paint theme script at the top of <head>, so the first paint
 * already has the stored or system theme. Preview routes (/preview/...) then
 * force ?theme=dark|light for deterministic screenshots, ignoring the stored
 * choice; the app keeps that override through ThemeProvider's forcedTheme.
 */
const PREVIEW_THEME = `(function(){if(location.pathname.indexOf("/preview/")!==0)return;var c=document.documentElement.classList,t=new URLSearchParams(location.search).get("theme")==="dark"?"dark":"light";c.remove("light","dark");c.add(t)})()`;

function lapisTheme(): Plugin {
  return {
    name: "lapis-theme-script",
    transformIndexHtml: () => [
      { tag: "script", children: themeScript, injectTo: "head-prepend" },
      { tag: "script", children: PREVIEW_THEME, injectTo: "head-prepend" },
    ],
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), lapisTheme()],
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
      // The public package name, so example sources can use the documented
      // consumer import (`@ctrl-k/lapis`) while sharing one component instance
      // with the rest of the docs app. globals.css still resolves to the package.
      {
        find: /^@ctrl-k\/lapis$/,
        replacement: fileURLToPath(new URL("../../packages/react/src/index.ts", import.meta.url)),
      },
      {
        find: /^@ctrl-k\/lapis\/(?!globals\.css$)([^/]+)$/,
        replacement: fileURLToPath(new URL("../../packages/react/src/components/$1", import.meta.url)),
      },
      // The whole barrel, used only by the playground frame's lazy scope.
      {
        find: /^@ctrl-k\/lapis-react$/,
        replacement: fileURLToPath(new URL("../../packages/react/src/index.ts", import.meta.url)),
      },
    ],
  },
});
