import { Suspense, use, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react"
import { cn } from "@ctrl-k/lapis-react/lib/utils"

import { PreviewErrorBoundary } from "@/components/error-boundary"
import { loadComponent } from "@/registry/load"
import { defaultValues, getScenario } from "@/registry/scenario"

interface ThumbnailOptions {
  /** Scenario to show instead of the doc's first one. */
  scenario?: string
  /**
   * Width (px) of the virtual canvas the scenario lays out in before it is
   * scaled to fit. `w-full` components fill it; wide ones keep their own size.
   */
  width?: number
  /** Overrides `MIN_HEIGHT_SCALE`, e.g. to show a whole chart rather than crop it. */
  minScale?: number
}

/** Canvas width for most scenarios: `max-w-sm`, what most of them are built for. */
const DEFAULT_WIDTH = 384
/** Gap between the scaled scenario and the frame's edges. */
const INSET = 16
/**
 * Never shrink a tall scenario below this just to fit its height: past it, the
 * thumbnail keeps this scale, pins to the top and fades out the bottom instead.
 */
const MIN_HEIGHT_SCALE = 0.5

/**
 * Per-component tweaks. The layout of a wide or dense scenario (log viewer,
 * table, chart) reads better laid out wider and scaled down than squeezed.
 */
const OPTIONS: Partial<Record<string, ThumbnailOptions>> = {
  chart: { width: 480, minScale: 0.35 },
  "area-chart": { width: 480, minScale: 0.35 },
  "bar-chart": { width: 480, minScale: 0.35 },
  "donut-chart": { width: 480, minScale: 0.35 },
  "line-chart": { width: 480, minScale: 0.35 },
  // A callout doesn't open in here, but beacons show.
  callout: { scenario: "beacons" },
  "chat-panel": { width: 448 },
  empty: { width: 448 },
  "log-viewer": { width: 560 },
  markdown: { width: 448 },
  "message-scroller": { width: 448 },
  table: { width: 520 },
}

/** `true` once `ref` has come within `rootMargin` of the viewport. Stays `true`. */
function useNearViewport(ref: RefObject<Element | null>, rootMargin: string) {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true)
          observer.disconnect()
        }
      },
      { rootMargin }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, rootMargin, near])
  return near
}

/**
 * Decorative, non-interactive render of a component's first scenario for its
 * card on the components list. The doc chunk loads only once the card nears the
 * viewport; until then (and while it loads) the frame is an empty surface of
 * the same height, so nothing shifts. The frame is `inert` and `aria-hidden`:
 * the card's own link carries the name, and clicks fall through to it.
 */
export function ComponentThumbnail({ slug, className }: { slug: string; className?: string }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const near = useNearViewport(frameRef, "300px 0px")

  return (
    <div
      ref={frameRef}
      inert
      aria-hidden="true"
      data-testid="component-thumbnail"
      className={cn(
        "pointer-events-none relative -mt-(--card-spacing) h-40 shrink-0 overflow-hidden border-b bg-muted/50 select-none",
        className
      )}
    >
      {near && (
        <PreviewErrorBoundary>
          <Suspense fallback={null}>
            <ThumbnailStage slug={slug} frameRef={frameRef} />
          </Suspense>
        </PreviewErrorBoundary>
      )}
    </div>
  )
}

interface Fit {
  scale: number
  /** Taller than the frame even at the minimum scale: pinned to the top and faded. */
  cropped: boolean
}

function ThumbnailStage({
  slug,
  frameRef,
}: {
  slug: string
  frameRef: RefObject<HTMLDivElement | null>
}) {
  const doc = use(loadComponent(slug))
  const options = OPTIONS[slug] ?? {}
  const minScale = options.minScale ?? MIN_HEIGHT_SCALE
  const scenario = doc && (getScenario(doc, options.scenario) ?? doc.scenarios[0])
  const canvasRef = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<Fit | null>(null)

  useLayoutEffect(() => {
    const frame = frameRef.current
    const canvas = canvasRef.current
    if (!frame || !canvas) return
    const measure = () => {
      // Layout sizes (offset*), so the current transform does not feed back in.
      let left = Infinity
      let top = Infinity
      let right = -Infinity
      let bottom = -Infinity
      for (const child of Array.from(canvas.children)) {
        if (!(child instanceof HTMLElement)) continue
        left = Math.min(left, child.offsetLeft)
        top = Math.min(top, child.offsetTop)
        right = Math.max(right, child.offsetLeft + child.offsetWidth)
        bottom = Math.max(bottom, child.offsetTop + child.offsetHeight)
      }
      const width = Math.max(right - left, 1)
      const height = Math.max(bottom - top, 1)
      const roomX = frame.clientWidth - INSET * 2
      const roomY = frame.clientHeight - INSET * 2
      const scale = Math.min(1, roomX / width, Math.max(roomY / height, minScale))
      const next = { scale, cropped: height * scale > roomY + 1 }
      setFit((prev) => (prev && prev.scale === next.scale && prev.cropped === next.cropped ? prev : next))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(frame)
    observer.observe(canvas)
    for (const child of Array.from(canvas.children)) observer.observe(child)
    return () => observer.disconnect()
  }, [frameRef, minScale])

  if (!scenario) return null

  return (
    <div
      className={cn(
        "absolute inset-0 flex justify-center",
        fit?.cropped
          ? "items-start pt-4 mask-b-from-70% mask-b-to-100%"
          : "items-center"
      )}
    >
      <div
        ref={canvasRef}
        className={cn(
          "relative flex w-(--canvas-width) shrink-0 scale-(--canvas-scale) items-center justify-center",
          fit?.cropped ? "origin-top" : "origin-center",
          !fit && "invisible"
        )}
        style={
          {
            "--canvas-width": `${options.width ?? DEFAULT_WIDTH}px`,
            "--canvas-scale": fit?.scale ?? 1,
          } as CSSProperties
        }
      >
        {scenario.render(defaultValues(scenario.controls))}
      </div>
    </div>
  )
}
