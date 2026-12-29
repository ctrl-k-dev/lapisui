"use client"

import { FieldSetDisabledContext } from "@ctrl-k/lapis-react/lib/fieldset-disabled"

/**
 * Goes around what renders in a portal. A native fieldset doesn't reach DOM
 * outside it, but context does.
 */
function OutsideFieldSet({ children }: { children?: React.ReactNode }) {
  return <FieldSetDisabledContext.Provider value={false}>{children}</FieldSetDisabledContext.Provider>
}

export { OutsideFieldSet }
