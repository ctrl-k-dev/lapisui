"use client"

import { cn } from "cn"

import { useFieldSetDisabled } from "@ctrl-k/lapis-react/lib/fieldset-disabled"

interface TriggerProps<State> {
  disabled?: boolean
  nativeButton?: boolean
  className?: string | ((state: State) => string | undefined)
}

/**
 * Props for a popup or panel trigger, which has no styles of its own but still
 * has to look and be disabled, also in a disabled FieldSet when it isn't a
 * <button>. Rendered as a Button, both dim the same element, so it dims once.
 */
function useBareTrigger<State, Props extends TriggerProps<State>>(props: Props & TriggerProps<State>): Props {
  const fieldSetDisabled = useFieldSetDisabled()
  const { className } = props
  const merge = (own?: string) =>
    cn(
      // `aria-disabled` is all Base UI sets on every trigger that isn't a <button>.
      // A <button> with it keeps focus, so it has to take the pointer.
      "disabled:pointer-events-none disabled:opacity-60 aria-disabled:opacity-60",
      props.nativeButton === false && "aria-disabled:pointer-events-none",
      own
    )
  return {
    ...props,
    disabled: fieldSetDisabled || props.disabled,
    className: typeof className === "function" ? (state: State) => merge(className(state)) : merge(className),
  }
}

export { useBareTrigger }
