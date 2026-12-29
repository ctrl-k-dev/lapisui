"use client"

import { Button as ButtonPrimitive } from "@base-ui/react/button"

import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"

/**
 * Base UI's Button for elements other than <button>, which a disabled fieldset
 * doesn't reach. Apart from button.tsx, so that file and its `buttonVariants`
 * still work in a server component.
 */
function FieldSetButton({ disabled, ...props }: ButtonPrimitive.Props) {
  const fieldSetDisabled = useFieldSetDisabled()
  return (
    <ButtonPrimitive
      {...props}
      disabled={fieldSetDisabled || disabled}
      // A popup trigger rendered as this passes tabIndex={0}, which would win
      // over Base UI's -1.
      {...(fieldSetDisabled && !props.focusableWhenDisabled && { tabIndex: -1 })}
    />
  )
}

export { FieldSetButton }
