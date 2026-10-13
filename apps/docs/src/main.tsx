import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { RouterProvider } from "react-router/dom"

import "@ctrl-k/lapis/globals.css"
import "@/styles/code.css"
import { Toaster } from "@ctrl-k/lapis-react/components/toast"
import { TooltipProvider } from "@ctrl-k/lapis-react/components/tooltip"
import { ThemeProvider } from "@/components/theme-provider"
import { isPreviewPath, previewThemeFromSearch } from "@/lib/preview-theme"
import { PlaygroundFrame } from "@/pages/playground-frame"
import { FRAME_PATH } from "@/playground/protocol"
import { router } from "@/router"

const forcedTheme = isPreviewPath(window.location.pathname)
  ? previewThemeFromSearch(window.location.search)
  : null

const root = createRoot(document.getElementById("root")!)

if (window.location.pathname === FRAME_PATH) {
  // The playground's sandboxed runtime. Opaque origin: no localStorage, so no
  // ThemeProvider. No StrictMode: double renders would duplicate user logs.
  root.render(<PlaygroundFrame />)
} else {
  root.render(
    <StrictMode>
      <ThemeProvider storageKey="lapis-theme" forcedTheme={forcedTheme}>
        <TooltipProvider>
          <Toaster>
            <RouterProvider router={router} />
          </Toaster>
        </TooltipProvider>
      </ThemeProvider>
    </StrictMode>
  )
}
