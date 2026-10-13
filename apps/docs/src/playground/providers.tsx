import type { ReactNode } from "react"

import { Toaster } from "@ctrl-k/lapis-react/components/toast"
import { TooltipProvider } from "@ctrl-k/lapis-react/components/tooltip"

/** Same app-level providers as the docs (and as the installation guide recommends). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <Toaster>{children}</Toaster>
    </TooltipProvider>
  )
}
