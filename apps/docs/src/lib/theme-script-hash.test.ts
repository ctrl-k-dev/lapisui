import { expect, it } from "vitest"

import { themeScript } from "@ctrl-k/lapis-react/components/theme-script"
import { THEME_SCRIPT_SHA256 } from "@/lib/theme-script-hash"

it("THEME_SCRIPT_SHA256 is the hash of themeScript", async () => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(themeScript))
  const base64 = btoa(String.fromCharCode(...new Uint8Array(digest)))
  expect(`sha256-${base64}`).toBe(THEME_SCRIPT_SHA256)
})
