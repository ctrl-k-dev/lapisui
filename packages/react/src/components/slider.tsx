"use client"

import * as React from "react"
import { Slider as SliderPrimitive } from "@base-ui/react/slider"
import { cn } from "cn"

import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"

function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  id,
  disabled,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
  "aria-describedby": ariaDescribedby,
  "aria-invalid": ariaInvalid,
  getAriaLabel,
  getAriaValueText,
  ...props
}: SliderPrimitive.Root.Props &
  Pick<SliderPrimitive.Thumb.Props, "getAriaLabel" | "getAriaValueText">) {
  const fieldSetDisabled = useFieldSetDisabled()

  // One thumb per value: arrays render a range, a plain number renders a single thumb.
  const current = value ?? defaultValue
  const _values = Array.isArray(current)
    ? current
    : typeof current === "number"
      ? [current]
      : [min]
  const isRange = _values.length > 1

  // The focusable element is each thumb's <input type="range">, so the name has
  // to land there. `aria-labelledby` on the root is forwarded to every thumb by
  // Base UI; `aria-label` is not, so we pass it down ourselves. Range thumbs get
  // "Minimum"/"Maximum" (prefixed with `aria-label` when given) so they can be
  // told apart; the root group keeps the overall label.
  const thumbAriaLabel = (index: number): string | undefined => {
    if (getAriaLabel) return getAriaLabel(index)
    if (!isRange) return ariaLabel
    const part =
      _values.length === 2
        ? index === 0
          ? "Minimum"
          : "Maximum"
        : `Thumb ${index + 1} of ${_values.length}`
    return ariaLabel ? `${ariaLabel} ${part.toLowerCase()}` : part
  }

  // `id` goes to the first thumb's input, so `<label htmlFor={id}>` names and
  // focuses it natively. A label can only point at one input, so a range also
  // references its labels by id: each thumb reads "<label> minimum", and the
  // group takes the label as its name.
  const generatedId = React.useId()
  const firstInput = React.useRef<HTMLInputElement | null>(null)
  const findLabels = isRange && !!id && !ariaLabel && !ariaLabelledby
  const [foundLabels, setFoundLabels] = React.useState<string>()
  const labelledby = findLabels ? foundLabels : undefined
  React.useLayoutEffect(() => {
    const input = firstInput.current
    if (!findLabels || !input) return
    const sync = () =>
      setFoundLabels(
        Array.from(input.labels ?? [], (label, i) => (label.id ||= `${generatedId}label-${i}`)).join(" ") ||
          undefined
      )
    sync()
    // A label can mount, or be pointed here, after the slider has rendered.
    const observer = new MutationObserver(sync)
    observer.observe(input.getRootNode(), {
      subtree: true,
      childList: true,
      attributeFilter: ["for", "id"],
    })
    return () => observer.disconnect()
  }, [findLabels, id, generatedId])

  // Base UI has no prop for the input's id, so set it on the thumb's children.
  const renderThumb = (inputId: string) => (thumbProps: React.ComponentProps<"div">) => {
    const { children } = thumbProps as { children: React.ReactElement<React.PropsWithChildren> }
    return (
      <div {...thumbProps}>
        {React.Children.map(children.props.children, (child) =>
          React.isValidElement<{ id?: string }>(child) && child.type === "input"
            ? React.cloneElement(child, { id: inputId })
            : child
        )}
      </div>
    )
  }

  // `aria-describedby` and `aria-invalid` belong on the inputs too. The thumb
  // forwards the first to its input but puts the second on its wrapper.
  const inputRef = React.useCallback(
    (input: HTMLInputElement | null) => {
      if (input && input.id === id) firstInput.current = input
      if (!input || ariaInvalid == null) return
      input.setAttribute("aria-invalid", String(ariaInvalid))
      return () => input.removeAttribute("aria-invalid")
    },
    [ariaInvalid, id]
  )

  return (
    <SliderPrimitive.Root
      className={cn("data-horizontal:w-full data-vertical:h-full", className)}
      data-slot="slider"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby ?? labelledby}
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      disabled={fieldSetDisabled || disabled}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="relative flex w-full touch-none items-center select-none data-disabled:opacity-60 data-vertical:h-full data-vertical:min-h-40 data-vertical:w-auto data-vertical:flex-col">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative grow overflow-hidden rounded-full bg-muted select-none data-horizontal:h-1 data-horizontal:w-full data-vertical:h-full data-vertical:w-1"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-primary select-none data-horizontal:h-full data-vertical:w-full"
          />
        </SliderPrimitive.Track>
        {Array.from({ length: _values.length }, (_, index) => {
          const inputId = id && (index === 0 ? id : `${generatedId}thumb-${index}`)
          // Referencing itself appends the thumb's own `aria-label`.
          const thumbLabelledby = labelledby && !getAriaLabel ? `${labelledby} ${inputId}` : undefined
          const label = thumbAriaLabel(index)
          return (
            <SliderPrimitive.Thumb
              data-slot="slider-thumb"
              key={index}
              index={index}
              render={inputId ? renderThumb(inputId) : undefined}
              aria-label={thumbLabelledby ? label?.toLowerCase() : label}
              // Omitted when unset, so Base UI still forwards the root's.
              {...(thumbLabelledby && { "aria-labelledby": thumbLabelledby })}
              aria-describedby={ariaDescribedby}
              inputRef={inputRef}
              getAriaValueText={getAriaValueText}
              className="relative block size-3 shrink-0 rounded-full border border-ring bg-white ring-ring/75 transition-[color,box-shadow] select-none after:absolute after:-inset-2 hover:ring-3 has-focus-visible:ring-3 has-focus-visible:outline-hidden active:ring-3 disabled:pointer-events-none disabled:opacity-60"
            />
          )
        })}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}

export { Slider }
