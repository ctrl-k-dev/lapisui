import type { ReactNode } from "react"

import { Toaster } from "@ctrl-k/lapis-react/components/toast"

/** Same app-level providers as the docs (and as the installation guide recommends). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <Toaster>{children}</Toaster>
  )
}
