"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"
import { cn } from "cn"

import { Button } from "@ctrl-k/lapis-react/components/button"
import { PopoverDescription, PopoverTitle } from "@ctrl-k/lapis-react/components/popover"
import { useCallout } from "@ctrl-k/lapis-react/hooks/use-callout"
import { OutsideFieldSet } from "@ctrl-k/lapis-react/lib/outside-fieldset"
import { FlaskConicalIcon, MegaphoneIcon } from "lucide-react"

declare const process: { env: { NODE_ENV?: string } }

type CalloutVariant = "feature" | "experimental" | "alpha" | "beta" | "preview"

const LABELS: Record<CalloutVariant, string> = {
  feature: "New",
  experimental: "Experimental",
  alpha: "Alpha",
  beta: "Beta",
  preview: "Preview",
}

interface CalloutBeaconProps {
  /**
   * `feature` is for something launched and new. The others are for something
   * that isn't launched yet, and differ only in the word they show.
   */
  variant?: CalloutVariant
  /** The variant's word in another language. */
  label?: string
  /** The heading, also used for the announcement and the beacon's name. */
  title: string
  /** The control it is about. Nothing renders while this is empty. */
  anchor: React.RefObject<Element | null>
  /** Whether this person hasn't seen it yet. When it opens is up to the component. */
  active: boolean
  /** Called once the person has dismissed it or used the control. Remember it, and set `active` to false. */
  onDismiss?: () => void
  /** The preferred side of the control. */
  side?: "top" | "bottom" | "inline-start" | "inline-end"
  align?: "start" | "center" | "end"
  /** CalloutDescription, and CalloutActions with a CalloutClose. */
  children?: React.ReactNode
}

interface CalloutProps extends CalloutBeaconProps {
  /** Which one opens when several callouts on the page could. The highest wins. */
  priority?: number
}

const CalloutContext = React.createContext<{ feature: boolean; dismiss: () => void } | null>(null)

function useCalloutPart(name: string) {
  const context = React.useContext(CalloutContext)
  if (!context) throw new Error(`${name} must be used within Callout or CalloutBeacon.`)
  return context
}

function CalloutBase({
  opensItself,
  variant = "feature",
  label = LABELS[variant],
  title,
  anchor,
  active,
  onDismiss,
  side = "bottom",
  align = "center",
  priority = 0,
  children,
}: CalloutProps & { opensItself: boolean }) {
  const feature = variant === "feature"
  const vertical = side === "top" || side === "bottom"
  const { open, openedBy, live, dismiss, popupRef, beaconRef, placeRef, ...callout } = useCallout({
    anchor,
    active,
    onDismiss,
    opensItself,
    priority,
    feature,
    vertical,
  })
  const [announcement, setAnnouncement] = React.useState("")
  const context = React.useMemo(() => ({ feature, dismiss }), [feature, dismiss])

  if (!callout.present) return null

  const beacon = callout.hasBeacon && (
    <PopoverPrimitive.Trigger
      ref={beaconRef}
      data-slot="callout-beacon"
      data-variant={variant}
      aria-label={`${label}: ${title}`}
      inert={!live}
      className={cn(
        "fixed flex size-6 cursor-pointer items-center justify-center rounded-full outline-none select-none transition-none duration-150 animate-in fade-in-0 focus-visible:ring-3 focus-visible:ring-ring/75 [&[inert]]:fill-mode-forwards [&[inert]]:animate-out [&[inert]]:fade-out-0 [&[inert]]:duration-100 data-anchor-hidden:not-focus:not-data-popup-open:invisible",
        callout.beaconHost && callout.layer ? "z-popover" : "z-raised"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative flex size-4 items-center justify-center rounded-full bg-background",
          feature ? "border-2 border-primary" : "border-[1.5px] border-dashed border-muted-foreground"
        )}
      >
        {/* All border, which forced colors keep. */}
        <span
          className={cn("rounded-full", feature ? "border-[3.5px] border-primary" : "border-[3px] border-muted-foreground")}
        />
        {feature && !callout.wasOpen && (
          <span className="absolute -inset-0.5 rounded-full border-2 border-primary opacity-0 motion-safe:animate-beacon-pulse" />
        )}
      </span>
    </PopoverPrimitive.Trigger>
  )

  const status = (
    <span role="status" aria-live="polite" className="sr-only">
      {open && openedBy === "self" ? announcement : ""}
    </span>
  )

  return (
    // No box and no data-slot, so ButtonGroup and flex gaps don't see it.
    <span ref={placeRef} className="contents">
      {/* A dialog hides what is outside it from screen readers. */}
      {callout.beaconHost ? createPortal(status, callout.beaconHost) : status}
      <PopoverPrimitive.Root
        open={open}
        onOpenChange={callout.onOpenChange}
        onOpenChangeComplete={(opened) => {
          const popup = popupRef.current
          const description = popup?.querySelector("[data-slot=callout-description]")?.textContent ?? ""
          setAnnouncement(opened ? `${label}: ${title}. ${description}` : "")
          if (process.env.NODE_ENV !== "production" && opened && !popup?.querySelector("[data-slot=callout-close]")) {
            console.warn(`Lapis Callout: "${title}" has no CalloutClose, so nothing in it says how to dismiss it.`)
          }
        }}
      >
        {beacon && callout.beaconHost ? createPortal(beacon, callout.beaconHost) : beacon}
        <PopoverPrimitive.Portal container={callout.layer ?? undefined}>
          <OutsideFieldSet>
            <PopoverPrimitive.Positioner
              dir={callout.direction}
              anchor={callout.popupAnchor}
              side={side}
              align={align}
              sideOffset={callout.sideOffset}
              arrowPadding={14}
              collisionPadding={16}
              // One above or below must not move to a physical left or right when it runs out of room.
              collisionAvoidance={{ fallbackAxisSide: vertical ? "none" : "end" }}
              className={cn(
                // Buttons in it transition the visibility they inherit, so opacity hides them at once.
                "isolate data-anchor-hidden:not-focus-within:invisible data-anchor-hidden:not-focus-within:opacity-0",
                callout.layer ? "z-popover" : "z-overlay"
              )}
            >
              <PopoverPrimitive.Popup
                ref={popupRef}
                data-slot="callout"
                data-variant={variant}
                initialFocus={openedBy === "self" ? false : undefined}
                finalFocus={openedBy === "self" ? false : undefined}
                className={cn(
                  "relative flex max-h-(--available-height) w-72 max-w-[calc(100vw-2rem)] flex-col rounded-xl border bg-popover text-sm text-popover-foreground shadow-(--shadow-floating) outline-none transition-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 data-closed:duration-100",
                  "motion-safe:data-[side=bottom]:slide-in-from-top-2 motion-safe:data-[side=bottom]:slide-out-to-top-2 motion-safe:data-[side=top]:slide-in-from-bottom-2 motion-safe:data-[side=top]:slide-out-to-bottom-2",
                  "motion-safe:data-[side=inline-end]:slide-in-from-start-2 motion-safe:data-[side=inline-end]:slide-out-to-start-2 motion-safe:data-[side=inline-start]:slide-in-from-end-2 motion-safe:data-[side=inline-start]:slide-out-to-end-2",
                  openedBy === "self" ? "data-open:duration-200" : "data-open:duration-100",
                  feature && "border-callout-border bg-callout"
                )}
              >
                <PopoverPrimitive.Arrow
                  data-slot="callout-arrow"
                  className={cn(
                    "size-2.5 rotate-45 bg-inherit [border-color:inherit]",
                    "data-[side=bottom]:-top-1.5 data-[side=bottom]:border-t data-[side=bottom]:border-l data-[side=top]:-bottom-1.5 data-[side=top]:border-r data-[side=top]:border-b",
                    "data-[side=inline-end]:-start-1.5 data-[side=inline-start]:-end-1.5 ltr:data-[side=inline-end]:border-b ltr:data-[side=inline-end]:border-l ltr:data-[side=inline-start]:border-t ltr:data-[side=inline-start]:border-r rtl:data-[side=inline-end]:border-t rtl:data-[side=inline-end]:border-r rtl:data-[side=inline-start]:border-b rtl:data-[side=inline-start]:border-l"
                  )}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]",
                    feature ? "bg-callout-glow" : "bg-callout-grid opacity-60"
                  )}
                >
                  {feature && (
                    <MegaphoneIcon
                      strokeWidth={1.5}
                      className="absolute -end-3 -top-3.5 size-20 text-primary opacity-30 rtl:-scale-x-100"
                    />
                  )}
                </span>
                <div className="relative flex min-h-0 flex-col overflow-y-auto rounded-[inherit] p-4">
                  {feature && <span className="text-xs font-semibold text-primary">{label}</span>}
                  <PopoverTitle
                    data-slot="callout-title"
                    className={cn(
                      "font-semibold",
                      feature ? "mt-0.5 mb-1.5 text-lg/snug" : "mb-1.5 flex gap-1.5 text-[0.9375rem]/5"
                    )}
                  >
                    {!feature && <FlaskConicalIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                    <span>
                      {title}
                      {!feature && (
                        <>
                          {" "}
                          <span className="inline-block text-xs font-medium text-popover-foreground/78">{label}</span>
                        </>
                      )}
                    </span>
                  </PopoverTitle>
                  <CalloutContext.Provider value={context}>{children}</CalloutContext.Provider>
                </div>
              </PopoverPrimitive.Popup>
            </PopoverPrimitive.Positioner>
          </OutsideFieldSet>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </span>
  )
}

/**
 * Points at one control to introduce what it does. It opens by itself and stays
 * until it is dismissed. Only one is open on the page: the others show a beacon.
 * Write it right after its control, so its beacon is next in the tab order.
 */
function Callout(props: CalloutProps) {
  return <CalloutBase {...props} opensItself />
}

/** The quiet version of Callout: a small beacon on the control, which opens the same popup. */
function CalloutBeacon(props: CalloutBeaconProps) {
  return <CalloutBase {...props} opensItself={false} />
}

function CalloutDescription({ className, ...props }: PopoverPrimitive.Description.Props) {
  return (
    <PopoverDescription
      data-slot="callout-description"
      className={cn("text-popover-foreground/78", className)}
      {...props}
    />
  )
}

function CalloutActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="callout-actions"
      className={cn("mt-3 flex flex-wrap items-center justify-end gap-1.5", className)}
      {...props}
    />
  )
}

/** Dismisses the callout. */
function CalloutClose({
  children = "Got it",
  onClick,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "disabled">) {
  const { feature, dismiss } = useCalloutPart("CalloutClose")
  return (
    <Button
      data-slot="callout-close"
      size="sm"
      variant={feature ? "default" : "secondary"}
      onClick={(event) => {
        onClick?.(event)
        dismiss()
      }}
      {...props}
    >
      {children}
    </Button>
  )
}

export { Callout, CalloutActions, CalloutBeacon, CalloutClose, CalloutDescription }
export type { CalloutBeaconProps, CalloutProps, CalloutVariant }
