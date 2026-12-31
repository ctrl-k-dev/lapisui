// Serves the SSR fixture: GET / renders app.tsx with react-dom/server, and
// /client.js is the hydration bundle, built with React's development build
// so hydration mismatches are reported.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { build, type Rolldown } from "vite";
import react from "@vitejs/plugin-react";

import { Document, readSetup } from "./app";

const dir = fileURLToPath(new URL(".", import.meta.url));

async function buildClient(): Promise<string> {
  const result = await build({
    configFile: false,
    root: dir,
    logLevel: "silent",
    mode: "development",
    plugins: [react()],
    define: { "process.env.NODE_ENV": JSON.stringify("development") },
    build: {
      write: false,
      minify: false,
      sourcemap: false,
      lib: { entry: `${dir}client.tsx`, formats: ["es"], fileName: "client" },
      // One file to serve, with the lazy tooltip in it.
      rolldownOptions: { output: { codeSplitting: false } },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]) as Rolldown.RolldownOutput[];
  const chunks = outputs.flatMap((o) => o.output).filter((o) => o.type === "chunk");
  if (chunks.length !== 1) throw new Error(`expected one client chunk, got ${chunks.length}`);
  return chunks[0].code;
}

export async function startThemeFixture() {
  const client = await buildClient();
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/client.js") {
      res.writeHead(200, { "content-type": "text/javascript" }).end(client);
    } else if (url.pathname === "/") {
      const html = renderToString(createElement(Document, readSetup(url.search)));
      res.writeHead(200, { "content-type": "text/html" }).end(`<!DOCTYPE html>${html}`);
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
