"use client"

import { Button as ButtonPrimitive } from "@base-ui/react/button"

import { FieldSetButton } from "@ctrl-k/lapis-react/lib/fieldset-button"
import { useLabelTooltip } from "@ctrl-k/lapis-react/lib/use-label-tooltip"

/**
 * The element behind Button. An icon-only one shows its name in a tooltip.
 * Apart from button.tsx, so that file and its `buttonVariants` still work in a
 * server component.
 */
function ButtonRoot({ iconOnly, ...props }: ButtonPrimitive.Props & { iconOnly: boolean }) {
  const [buttonProps, tooltip] = useLabelTooltip(props, {
    iconOnly,
    focusableWhenDisabled: props.focusableWhenDisabled,
  })
  // A disabled FieldSet disables a native <button> by itself.
  const Primitive = props.nativeButton === false ? FieldSetButton : ButtonPrimitive
  return (
    <>
      <Primitive {...buttonProps} />
      {tooltip}
    </>
  )
}

export { ButtonRoot }
