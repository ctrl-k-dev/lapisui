"use client"

// Whether a control sits in a disabled FieldSet. The browser disables native
// controls in a <fieldset disabled>, but not the ones Base UI renders as a
// <span> or <div>, so those read this. It lives here so that a Checkbox doesn't
// pull in field.tsx.
import * as React from "react"

/**
 * `"own"`: only the nearest FieldSet is disabled, so its legend stays enabled.
 * `"outer"`: a FieldSet further out is, which takes that legend with it.
 */
type FieldSetDisabled = false | "own" | "outer"

const FieldSetDisabledContext = React.createContext<FieldSetDisabled>(false)

/** Whether a FieldSet around this component disables it, as a native one would. */
function useFieldSetDisabled() {
  return React.useContext(FieldSetDisabledContext) !== false
}

export { FieldSetDisabledContext, useFieldSetDisabled }
