import type * as React from "react"

export function Field(props: React.ComponentProps<"input">) {
  return <input className="bg-transparent dark:bg-input/30" {...props} />
}
