import { Field, FieldLabel, FieldTitle } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ctrl-k/lapis-react/components/select"
import { Slider } from "@ctrl-k/lapis-react/components/slider"
import { Switch } from "@ctrl-k/lapis-react/components/switch"
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"
import type { Control, ControlValue } from "@/registry/types"

/** Inner width of the controls sidebar (sm:w-60 less its padding), in px. */
const TOGGLE_GROUP_BUDGET = 208
/** Rough average glyph width of the sm toggle label (12.8px Inter, medium). */
const CHAR_WIDTH = 6.5
/** Per-item chrome: 24px horizontal padding, 2px border, 8px gap. */
const ITEM_CHROME = 34

/** Option sets that fit on one row render as a ToggleGroup, the rest as a Select. */
function prefersToggleGroup(options: readonly string[]) {
  const chars = options.reduce((sum, option) => sum + option.length, 0)
  const estimated = chars * CHAR_WIDTH + options.length * ITEM_CHROME - 8
  return estimated <= TOGGLE_GROUP_BUDGET
}

/** One playground control, chosen by the control's `type`. */
export function ControlField({
  control,
  value,
  onChange,
  idPrefix,
}: {
  control: Control
  value: ControlValue
  onChange: (value: ControlValue) => void
  idPrefix: string
}) {
  const id = `${idPrefix}-${control.name}`
  const testId = `control-${control.name}`

  switch (control.type) {
    case "boolean":
      return (
        <Field orientation="horizontal">
          <FieldLabel htmlFor={id} className="font-normal">
            {control.label}
          </FieldLabel>
          <Switch
            id={id}
            size="sm"
            checked={Boolean(value)}
            onCheckedChange={(checked) => onChange(checked)}
            data-testid={testId}
          />
        </Field>
      )

    case "select": {
      const labelId = `${id}-label`
      if (prefersToggleGroup(control.options)) {
        return (
          <Field>
            <FieldTitle id={labelId}>{control.label}</FieldTitle>
            <ToggleGroup
              aria-labelledby={labelId}
              variant="outline"
              size="sm"
              value={[String(value)]}
              onValueChange={(next) => {
                if (next[0] !== undefined) onChange(next[0])
              }}
              data-testid={testId}
            >
              {control.options.map((option) => (
                <ToggleGroupItem key={option} value={option}>
                  {option}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </Field>
        )
      }
      const items = control.options.map((option) => ({ label: option, value: option }))
      return (
        <Field>
          <FieldLabel htmlFor={id}>{control.label}</FieldLabel>
          <Select
            items={items}
            value={String(value)}
            onValueChange={(next) => {
              if (next !== null) onChange(next)
            }}
          >
            <SelectTrigger id={id} size="sm" className="w-full" data-testid={testId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {items.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
      )
    }

    case "text":
      return (
        <Field>
          <FieldLabel htmlFor={id}>{control.label}</FieldLabel>
          <Input
            id={id}
            value={String(value)}
            onChange={(event) => onChange(event.target.value)}
            data-testid={testId}
          />
        </Field>
      )

    case "number":
      return (
        <Field>
          <FieldLabel htmlFor={id}>{control.label}</FieldLabel>
          <Input
            id={id}
            type="number"
            inputMode="decimal"
            min={control.min}
            max={control.max}
            step={control.step}
            value={String(value)}
            onChange={(event) => {
              const next = event.target.valueAsNumber
              if (!Number.isNaN(next)) onChange(next)
            }}
            data-testid={testId}
          />
        </Field>
      )

    case "range": {
      const labelId = `${id}-label`
      return (
        <Field>
          <div className="flex items-center justify-between gap-2">
            <FieldTitle id={labelId}>{control.label}</FieldTitle>
            <output htmlFor={id} className="font-mono text-xs text-muted-foreground tabular-nums">
              {String(value)}
            </output>
          </div>
          <Slider
            id={id}
            aria-labelledby={labelId}
            min={control.min}
            max={control.max}
            step={control.step ?? 1}
            value={Number(value)}
            onValueChange={(next) => onChange(Array.isArray(next) ? next[0] : next)}
            data-testid={testId}
          />
        </Field>
      )
    }
  }
}
