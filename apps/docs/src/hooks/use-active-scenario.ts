import { useSearchParams } from "react-router"

import { getScenario } from "@/registry/scenario"
import type { ComponentDoc } from "@/registry/types"

/** `?scenario=<id>` selects the scenario; the first scenario is the default. */
export function useActiveScenario(doc: ComponentDoc) {
  const [searchParams, setSearchParams] = useSearchParams()
  const scenario = getScenario(doc, searchParams.get("scenario")) ?? doc.scenarios[0]

  function setScenario(id: string) {
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params)
        if (id === doc.scenarios[0].id) next.delete("scenario")
        else next.set("scenario", id)
        return next
      },
      { replace: true, preventScrollReset: true }
    )
  }

  return [scenario, setScenario] as const
}
