/**
 * Everything playground code can import. Heavy (the whole component barrel,
 * every lucide icon, recharts, TanStack Form, zod), so it is only ever loaded
 * with `import()` from the sandboxed frame.
 */
import * as React from "react"
import * as jsxRuntime from "react/jsx-runtime"
import * as lapis from "@ctrl-k/lapis-react"
import * as lucide from "lucide-react"
import * as recharts from "recharts"
import * as tanstackForm from "@tanstack/react-form"
import * as zod from "zod"

import type { ScopeKey } from "./rewrite"

export const scope: Record<ScopeKey, Record<string, unknown>> = {
  "@ctrl-k/lapis": lapis,
  react: React,
  "react/jsx-runtime": jsxRuntime,
  "lucide-react": lucide,
  recharts,
  "@tanstack/react-form": tanstackForm,
  zod,
}
