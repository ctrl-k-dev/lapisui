import type { ComponentProps, CSSProperties } from "react"

import { cn } from "@ctrl-k/lapis-react/lib/utils"
import type { useSandbox } from "./use-sandbox"

/** The sandboxed preview `<iframe>`. Pass `frameProps` from `useSandbox`. */
export function SandboxFrame({
  frameProps,
  title,
  className,
  height,
  ...props
}: Omit<ComponentProps<"iframe">, "ref" | "src" | "sandbox"> & {
  frameProps: ReturnType<typeof useSandbox>["frameProps"]
  title: string
  /** Fixed height in px (auto-sizing parents); omit to fill the container. */
  height?: number
}) {
  return (
    <iframe
      {...props}
      {...frameProps}
      title={title}
      data-testid="playground-iframe"
      className={cn("block w-full border-0 bg-background", height !== undefined && "h-(--frame-height)", className)}
      style={height === undefined ? undefined : ({ "--frame-height": `${height}px` } as CSSProperties)}
    />
  )
}
