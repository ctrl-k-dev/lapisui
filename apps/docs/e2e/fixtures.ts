import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

export { expect, type FrameLocator, type Page } from "@playwright/test";

// Scenarios use real image URLs (e.g. the avatar's https://github.com/shadcn.png)
// so the copied code works. In tests, any image from another origin gets this
// local PNG instead: no network flakes, and screenshots stay stable.
const IMAGE = readFileSync(fileURLToPath(new URL("./assets/avatar.png", import.meta.url)));

export const test = base.extend({
  context: async ({ context, baseURL }, use) => {
    const origin = new URL(baseURL ?? "http://localhost").origin;
    await context.route(
      (url) => url.origin !== origin && /^https?:$/.test(url.protocol),
      (route) =>
        route.request().resourceType() === "image"
          ? route.fulfill({ status: 200, contentType: "image/png", body: IMAGE })
          : route.continue(),
    );
    await use(context);
  },
});
