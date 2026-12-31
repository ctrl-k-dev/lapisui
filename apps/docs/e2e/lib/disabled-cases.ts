import type * as Lapis from "@ctrl-k/lapis";
import type { ComponentProps, JSXElementConstructor } from "react";

/**
 * Every public component that takes `disabled`, and how disabled-look.spec.ts
 * checks it. The list of names comes from the package's types, so `pnpm
 * typecheck` fails when a component that takes `disabled` is missing here, or
 * when one listed here no longer does.
 */
type TakesDisabled<Props> = Props extends unknown ? ("disabled" extends keyof Props ? true : never) : never;
/** Not hooks and helpers such as `cn`, which start with a small letter. */
type ComponentName = Extract<keyof typeof Lapis, Capitalize<keyof typeof Lapis>>;
type DisabledComponent = {
  [Name in ComponentName]: (typeof Lapis)[Name] extends JSXElementConstructor<any>
    ? [TakesDisabled<ComponentProps<(typeof Lapis)[Name]>>] extends [never]
      ? never
      : Name
    : never;
}[ComponentName];

type Case = {
  /**
   * The component in the smallest working example. `own` holds the `disabled`
   * under test, `self` that and an `onClick` that counts, `as` one of `variants`.
   */
  jsx: string;
  /** Other elements to render it as, on top of its default one. */
  variants?: readonly (keyof typeof AS)[];
  /** Opens in a portal, which a FieldSet doesn't reach, and holds one tab stop for all its items. */
  popup?: boolean;
  /** Why a FieldSet around it doesn't disable it. */
  notInFieldSet?: string;
  /** Why it isn't checked in NESTINGS. */
  notNested?: string;
  /** Why Tab reaches it while it is disabled by its own prop. */
  tabStop?: string;
  /** Why Tab doesn't reach it while it is enabled. */
  noTabStop?: string;
  /** Text and icons that aren't dimmed to 60%, and why. */
  notDimmed?: { selector: string; reason: string };
};

/** What replaces `{...as}`. */
export const AS = {
  span: `nativeButton={false} render={<span className="inline-flex" />}`,
  button: `nativeButton render={<button type="button" />}`,
  Button: `render={<Button />}`,
  "span Button": `nativeButton={false} render={<Button nativeButton={false} render={<span />} />}`,
};
const TRIGGER = ["span", "Button", "span Button"] as const;

const ONLY_WAY_IN = "The group keeps its tab stop on its only item, which could be the only way in.";
const LAYOUT = "It arranges the layout and has no value to submit.";
const inForm = (name: string, props = "", disabled = "self") =>
  `<InForm name="${name}">{(field) => <field.${name} label="Label" ${props} {...${disabled}} />}</InForm>`;
const inQuestionnaire = (jsx: string) =>
  `<Questionnaire>
    {["one", "two", "three"].map((name) => <QuestionnaireItem key={name} name={name} />)}
    ${jsx}
  </Questionnaire>`;
const inMenu = (jsx: string, root = "") =>
  `<DropdownMenu open modal={false} ${root}>
    <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
    <DropdownMenuContent data-cell={name}>${jsx}</DropdownMenuContent>
  </DropdownMenu>`;

/** Every component with `disabled`: how to check it, or why there is nothing to check. */
export const DISABLED: Record<DisabledComponent, Case | string> = {
  Accordion: { jsx: `<Accordion {...own}><AccordionItem value="a"><AccordionTrigger onClick={act} {...as}>Title</AccordionTrigger><AccordionContent>Text</AccordionContent></AccordionItem></Accordion>`, variants: ["span"] },
  AccordionItem: { jsx: `<Accordion><AccordionItem value="a" {...own}><AccordionTrigger onClick={act} {...as}>Title</AccordionTrigger><AccordionContent>Text</AccordionContent></AccordionItem></Accordion>`, variants: ["span"] },
  AccordionTrigger: { jsx: `<Accordion><AccordionItem value="a"><AccordionTrigger {...self} {...as}>Title</AccordionTrigger><AccordionContent>Text</AccordionContent></AccordionItem></Accordion>`, variants: ["span"] },
  AlertDialogAction: { jsx: `<AlertDialogAction {...self} {...as}>Delete</AlertDialogAction>`, variants: ["span"] },
  AlertDialogCancel: { jsx: `<AlertDialog open><AlertDialogCancel {...self} {...as}>Cancel</AlertDialogCancel></AlertDialog>`, variants: ["span Button"] },
  AlertDialogTrigger: { jsx: `<AlertDialog><AlertDialogTrigger {...self} {...as}>Open</AlertDialogTrigger></AlertDialog>`, variants: TRIGGER },
  AttachmentAction: { jsx: `<AttachmentAction aria-label="Remove" {...self} {...as}><XIcon /></AttachmentAction>`, variants: ["span"] },
  AttachmentTrigger: { jsx: `<Attachment><AttachmentMedia><XIcon /></AttachmentMedia><AttachmentContent><AttachmentTitle>File</AttachmentTitle><AttachmentDescription>12 kB</AttachmentDescription></AttachmentContent><AttachmentTrigger aria-label="Open" {...self} /></Attachment>`, notNested: "An Attachment is a card of its own." },
  Button: { jsx: `<Button {...self} {...as}>Button</Button>`, variants: ["span"] },
  Checkbox: { jsx: `<Checkbox aria-label="Checkbox" defaultChecked {...self} {...as} />`, variants: ["button"] },
  CheckboxField: { jsx: inForm("CheckboxField") },
  Collapsible: { jsx: `<Collapsible {...own}><CollapsibleTrigger onClick={act} {...as}>Details <CollapsibleIndicator /></CollapsibleTrigger><CollapsibleContent>Text</CollapsibleContent></Collapsible>`, variants: TRIGGER },
  CollapsibleTrigger: { jsx: `<Collapsible><CollapsibleTrigger {...self} {...as}>Details <CollapsibleIndicator /></CollapsibleTrigger><CollapsibleContent>Text</CollapsibleContent></Collapsible>`, variants: TRIGGER },
  ColorPicker: { jsx: `<ColorPicker aria-label="Color" eyeDropper sliders defaultValue="#205cfc" {...own} />` },
  Combobox: { jsx: `<Combobox items={FRUIT} multiple defaultValue={FRUIT} {...own}><ComboboxChips><ComboboxValue>{(values) => values.map((value) => <ComboboxChip key={value}>{value}</ComboboxChip>)}</ComboboxValue><ComboboxChipsInput aria-label="Fruit" onClick={act} /></ComboboxChips></Combobox>` },
  ComboboxChipsInput: { jsx: `<Combobox items={FRUIT} multiple><ComboboxChips><ComboboxChipsInput aria-label="Fruit" {...self} /></ComboboxChips></Combobox>` },
  ComboboxInput: { jsx: `<Combobox items={FRUIT} defaultValue="Apple"><ComboboxInput aria-label="Fruit" showClear {...self} /></Combobox>` },
  ComboboxItem: { popup: true, jsx: `<Combobox items={FRUIT} open><ComboboxInput aria-label="Fruit" /><ComboboxContent data-cell={name}><ComboboxList>{(item) => <ComboboxItem key={item} value={item} {...self}>{item}</ComboboxItem>}</ComboboxList></ComboboxContent></Combobox>` },
  ComboboxTrigger: { jsx: `<Combobox items={FRUIT}><ComboboxTrigger {...self} {...as}>Pick</ComboboxTrigger></Combobox>`, variants: TRIGGER },
  CommandInput: { jsx: `<Command><CommandInput placeholder="Search" {...self} /></Command>`, notDimmed: { selector: "svg", reason: "The search icon already rests at 50%." } },
  CommandItem: { jsx: `<Command label="Commands"><CommandList><CommandItem onSelect={act} {...own}>Open</CommandItem></CommandList></Command>`, noTabStop: "Focus stays in the CommandInput." },
  CopyButton: { jsx: `<CopyButton value="Hello" {...self} {...as}>Copy greeting</CopyButton>`, variants: ["span"] },
  DialogClose: { jsx: `<Dialog open><DialogClose {...self} {...as}>Close</DialogClose></Dialog>`, variants: TRIGGER },
  DialogTrigger: { jsx: `<Dialog><DialogTrigger {...self} {...as}>Open</DialogTrigger></Dialog>`, variants: TRIGGER },
  DropdownMenu: { jsx: `<DropdownMenu {...own}><DropdownMenuTrigger onClick={act} {...as}>Menu</DropdownMenuTrigger></DropdownMenu>`, variants: TRIGGER },
  DropdownMenuCheckboxItem: { popup: true, jsx: inMenu(`<DropdownMenuCheckboxItem checked {...self}>Grid</DropdownMenuCheckboxItem>`) },
  DropdownMenuItem: { popup: true, jsx: inMenu(`<DropdownMenuItem {...self}>Rename <DropdownMenuShortcut>R</DropdownMenuShortcut></DropdownMenuItem>`) },
  DropdownMenuRadioGroup: { popup: true, jsx: inMenu(`<DropdownMenuRadioGroup value="a" {...own}><DropdownMenuRadioItem value="a" onClick={act}>A</DropdownMenuRadioItem></DropdownMenuRadioGroup>`) },
  DropdownMenuRadioItem: { popup: true, jsx: inMenu(`<DropdownMenuRadioGroup value="a"><DropdownMenuRadioItem value="a" {...self}>A</DropdownMenuRadioItem></DropdownMenuRadioGroup>`) },
  DropdownMenuSub: { popup: true, jsx: inMenu(`<DropdownMenuSub {...own}><DropdownMenuSubTrigger onClick={act}>Share</DropdownMenuSubTrigger></DropdownMenuSub>`) },
  DropdownMenuSubTrigger: { popup: true, jsx: inMenu(`<DropdownMenuSub><DropdownMenuSubTrigger {...self}>Share</DropdownMenuSubTrigger></DropdownMenuSub>`) },
  DropdownMenuTrigger: { jsx: `<DropdownMenu><DropdownMenuTrigger {...self} {...as}>Menu</DropdownMenuTrigger></DropdownMenu>`, variants: TRIGGER },
  FieldSet: { jsx: `<FieldSet {...own}><Checkbox aria-label="Checkbox" onClick={act} /><Input aria-label="Input" /></FieldSet>` },
  Input: { jsx: `<Input aria-label="Input" defaultValue="Ada" {...self} />` },
  InputGroupButton: { jsx: `<InputGroup><InputGroupButton {...self} {...as}>Copy</InputGroupButton></InputGroup>`, variants: ["span"] },
  InputGroupInput: { jsx: `<InputGroup><InputGroupAddon><InputGroupText>$</InputGroupText></InputGroupAddon><InputGroupInput aria-label="Amount" defaultValue="1" {...self} /></InputGroup>` },
  InputGroupTextarea: { jsx: `<InputGroup><InputGroupTextarea aria-label="Note" defaultValue="1" {...self} /><InputGroupAddon align="block-end"><InputGroupText>0 / 9</InputGroupText></InputGroupAddon></InputGroup>` },
  MessageAction: { jsx: `<MessageAction label="Share" {...self} {...as}><XIcon /></MessageAction>`, variants: ["span"] },
  MessageCopyAction: { jsx: `<MessageCopyAction text="Hello" {...self} {...as} />`, variants: ["span"] },
  MessageRegenerateAction: { jsx: `<MessageRegenerateAction {...self} {...as} />`, variants: ["span"] },
  MessageScrollerButton: { jsx: `<MessageScrollerProvider><MessageScroller className="h-32"><MessageScrollerViewport tabIndex={-1}><MessageScrollerContent><MessageScrollerItem><div className="h-96" /></MessageScrollerItem></MessageScrollerContent></MessageScrollerViewport><MessageScrollerButton direction="start" {...self} /></MessageScroller></MessageScrollerProvider>` },
  PopoverTrigger: { jsx: `<Popover><PopoverTrigger {...self} {...as}>Open</PopoverTrigger></Popover>`, variants: TRIGGER },
  PromptInput: { jsx: `<PromptInput defaultValue="Hello" {...own}><PromptInputTextarea /><PromptInputFooter><PromptInputTools><PromptInputAttachButton onFiles={act} /></PromptInputTools><PromptInputSubmit onClick={act} /></PromptInputFooter></PromptInput>`, tabStop: "Send only takes `aria-disabled`, so that it keeps focus while the draft is sent." },
  PromptInputAttachButton: { jsx: `<PromptInput><PromptInputAttachButton onFiles={act} {...self} {...as} /></PromptInput>`, variants: ["span"] },
  PromptInputButton: { jsx: `<PromptInput><PromptInputButton {...self} {...as}>Search</PromptInputButton></PromptInput>`, variants: ["span"] },
  PromptInputSubmit: { jsx: `<PromptInput defaultValue="Hello"><PromptInputSubmit {...self} /></PromptInput>` },
  PromptSuggestion: { jsx: `<PromptSuggestion {...self} {...as}>Summarize</PromptSuggestion>`, variants: ["span"] },
  QuestionnaireChoice: { jsx: `<Questionnaire><QuestionnaireItem name="one"><QuestionnaireChoices><QuestionnaireChoice value="a" {...self}>A <QuestionnaireChoiceDescription>Text</QuestionnaireChoiceDescription></QuestionnaireChoice></QuestionnaireChoices></QuestionnaireItem></Questionnaire>` },
  QuestionnaireInput: { jsx: `<Questionnaire><QuestionnaireItem name="one"><QuestionnaireInput aria-label="Answer" defaultValue="A" {...self} /></QuestionnaireItem></Questionnaire>` },
  QuestionnaireItem: "A disabled question is left out, so there is nothing to look at.",
  QuestionnaireNext: { jsx: inQuestionnaire(`<QuestionnaireNext {...self} />`) },
  QuestionnairePrevious: { jsx: inQuestionnaire(`<QuestionnairePrevious {...self} />`).replace("<Questionnaire>", `<Questionnaire defaultItem="two">`) },
  QuestionnaireSkip: { jsx: inQuestionnaire(`<QuestionnaireSkip {...self} />`) },
  QuestionnaireSubmit: { jsx: `<Questionnaire onSubmit={act}><QuestionnaireItem name="one" /><QuestionnaireSubmit {...self} /></Questionnaire>` },
  RadioGroup: { jsx: `<RadioGroup aria-label="Radios" defaultValue="Apple" {...own}>{FRUIT.map((fruit) => <RadioGroupItem key={fruit} value={fruit} aria-label={fruit} {...as} />)}</RadioGroup>`, variants: ["button"] },
  RadioGroupField: { jsx: inForm("RadioGroupField", `options={OPTIONS}`, "own") },
  RadioGroupItem: { jsx: `<RadioGroup aria-label="Radios"><RadioGroupItem value="Apple" aria-label="Apple" {...self} {...as} /></RadioGroup>`, variants: ["button"], tabStop: ONLY_WAY_IN },
  ResizableHandle: { jsx: `<ResizablePanelGroup className="h-16"><ResizablePanel /><ResizableHandle withHandle aria-label="Resize" {...own} /><ResizablePanel /></ResizablePanelGroup>`, notInFieldSet: LAYOUT },
  ResizablePanel: "`disabled` fixes the size of the panel, which isn't a control. The handle has its own `disabled`.",
  ResizablePanelGroup: { jsx: `<ResizablePanelGroup className="h-16" {...own}><ResizablePanel /><ResizableHandle withHandle aria-label="Resize" /><ResizablePanel /></ResizablePanelGroup>`, notInFieldSet: LAYOUT },
  Select: { jsx: `<Select items={OPTIONS} defaultValue="Apple" {...own}><SelectTrigger aria-label="Fruit" onClick={act} {...as}><SelectValue /></SelectTrigger></Select>`, variants: ["span"] },
  SelectField: { jsx: inForm("SelectField", `options={OPTIONS}`) },
  SelectItem: { popup: true, jsx: `<Select items={OPTIONS} open defaultValue="Apple"><SelectTrigger aria-label="Fruit"><SelectValue /></SelectTrigger><SelectContent data-cell={name}><SelectItem value="Apple" {...self}>Apple</SelectItem></SelectContent></Select>` },
  SelectTrigger: { jsx: `<Select items={OPTIONS} defaultValue="Apple"><SelectTrigger aria-label="Fruit" {...self} {...as}><SelectValue /></SelectTrigger></Select>`, variants: ["span"] },
  SheetClose: { jsx: `<Sheet open><SheetClose {...self} {...as}>Close</SheetClose></Sheet>`, variants: TRIGGER },
  SheetTrigger: { jsx: `<Sheet><SheetTrigger {...self} {...as}>Open</SheetTrigger></Sheet>`, variants: TRIGGER },
  Slider: { jsx: `<Slider aria-label="Slider" defaultValue={20} {...own} />` },
  SliderField: { jsx: inForm("SliderField", "", "own"), notNested: "It is a Field with a label of its own." },
  SubmitButton: { jsx: `<InForm name="TextField">{(field, form) => <form.SubmitButton {...self}>Save</form.SubmitButton>}</InForm>` },
  Switch: { jsx: `<Switch aria-label="Switch" {...self} {...as} />`, variants: ["button"] },
  SwitchField: { jsx: inForm("SwitchField") },
  TabsTrigger: { jsx: `<Tabs defaultValue="b"><TabsList><TabsTrigger value="a" {...self} {...as}>A</TabsTrigger></TabsList></Tabs>`, variants: ["span"], tabStop: ONLY_WAY_IN },
  Textarea: { jsx: `<Textarea aria-label="Textarea" defaultValue="Ada" {...self} />` },
  TextareaField: { jsx: inForm("TextareaField") },
  TextField: { jsx: inForm("TextField") },
  ToastAction: { jsx: `<InToast><ToastAction {...self} {...as}>Undo</ToastAction></InToast>`, variants: ["span Button"] },
  ToastClose: { jsx: `<InToast><ToastClose {...self} {...as} /></InToast>`, variants: ["span Button"] },
  Toggle: { jsx: `<Toggle {...self} {...as}>Bold</Toggle>`, variants: ["span"] },
  ToggleGroup: { jsx: `<ToggleGroup aria-label="Toggles" {...own}><ToggleGroupItem value="a" {...as}>A</ToggleGroupItem><ToggleGroupItem value="b" {...as}>B</ToggleGroupItem></ToggleGroup>`, variants: ["span"] },
  ToggleGroupItem: { jsx: `<ToggleGroup aria-label="Toggles"><ToggleGroupItem value="a" {...self} {...as}>A</ToggleGroupItem></ToggleGroup>`, variants: ["span"] },
  Tooltip: "`disabled` turns off the tooltip, not the control it describes.",
  TooltipTrigger: "`disabled` turns off the tooltip, not the control it describes.",
};

/** States of a component that the list above doesn't have. */
const MORE: Record<string, Case> = {
  "Button with focusableWhenDisabled": { jsx: `<Button focusableWhenDisabled {...self} {...as}>Button</Button>`, variants: ["span"], tabStop: "That is what `focusableWhenDisabled` is for." },
  "Trigger as a Button with focusableWhenDisabled": { jsx: `<Dialog><DialogTrigger {...self} render={<Button focusableWhenDisabled />}>Open</DialogTrigger></Dialog>`, tabStop: "That is what `focusableWhenDisabled` is for." },
  "CopyButton with only an icon": { jsx: `<CopyButton value="Hello" label="Copy greeting" {...self} {...as} />`, variants: ["span"] },
  "Checkbox, invalid": { jsx: `<Checkbox aria-label="Checkbox" aria-invalid {...self} />` },
  "Checkbox before a Label": { jsx: `<div className="flex"><Checkbox id="a" {...self} /><Label htmlFor="a">Label</Label></div>` },
  "RadioGroupItem before a Label": { jsx: `<RadioGroup aria-label="Radios" {...own}><RadioGroupItem id="b" value="b" onClick={act} /><Label htmlFor="b">Label</Label></RadioGroup>` },
  "Switch before a Label": { jsx: `<div className="flex"><Switch id="c" {...self} /><Label htmlFor="c">Label</Label></div>` },
  "Combobox with a trigger": { jsx: `<Combobox items={FRUIT} {...own}><ComboboxTrigger onClick={act} {...as}>Pick</ComboboxTrigger></Combobox>`, variants: ["span"] },
};

/** Each case with its default element, then with each variant. */
function expand(cases: Record<string, Case | string>) {
  const cells: Record<string, Case> = {};
  for (const [name, entry] of Object.entries(cases)) {
    if (typeof entry === "string") continue;
    cells[name] = { ...entry, jsx: entry.jsx.replaceAll("{...as}", "") };
    for (const as of entry.variants ?? []) cells[`${name} as ${as}`] = { ...entry, jsx: entry.jsx.replaceAll("{...as}", AS[as]) };
  }
  return cells;
}

export const CELLS = expand({ ...DISABLED, ...MORE });

/** What controls are often put in. `dim` is `data-disabled`, through which a Field dims its text. */
export const NESTINGS: Record<string, (jsx: string) => string> = {
  "in a Field": (jsx) => `<Field {...dim}><FieldLabel>Label</FieldLabel>${jsx}</Field>`,
  "in a FieldLabel": (jsx) => `<Field {...dim}><FieldLabel>Label ${jsx}</FieldLabel></Field>`,
  "in a card": (jsx) =>
    `<FieldLabel><Field orientation="horizontal" {...dim}><FieldContent><FieldTitle>Title</FieldTitle></FieldContent>${jsx}</Field></FieldLabel>`,
  "in a card in a Field": (jsx) =>
    `<Field {...dim}><FieldLabel><Field orientation="horizontal" {...dim}><FieldContent><FieldTitle>Title</FieldTitle><FieldDescription>Text</FieldDescription></FieldContent>${jsx}</Field></FieldLabel></Field>`,
  "in a Label": (jsx) => `<div className="group" {...dim}><Label>Label ${jsx}</Label></div>`,
  "in an InputGroup": (jsx) =>
    `<InputGroup><InputGroupInput aria-label="Input" {...own} /><InputGroupAddon align="inline-end">${jsx}<InputGroupText>Text</InputGroupText></InputGroupAddon></InputGroup>`,
  "in a disabled InputGroup": (jsx) =>
    `<InputGroup {...dim}><InputGroupInput aria-label="Input" {...own} /><InputGroupAddon align="inline-end">${jsx}<InputGroupText>Text</InputGroupText></InputGroupAddon></InputGroup>`,
  "in a ButtonGroup": (jsx) => `<ButtonGroup>${jsx}<Button {...own}>Button</Button></ButtonGroup>`,
};

/** A playground page with each of `cells` (name to JSX) in a box, all of them enabled, disabled or in a disabled FieldSet. */
export function cellsPage(cells: Record<string, Case>) {
  const code = Object.values(cells)
    .map((cell) => cell.jsx)
    .join("\n");
  const local = ["InForm", "InToast", "XIcon"];
  const used = [...new Set([...code.matchAll(/<([A-Z]\w+)/g)].map((match) => match[1]))].filter((name) => !local.includes(name));
  const imports = new Set([...used, "Button", "FieldSet", "Toast", "ToastContent", "ToastProvider", "ToastViewport"]);
  return `
import * as React from "react"
import { XIcon } from "lucide-react"
import { createToastManager, useForm, useToastManager, ${[...imports].join(", ")} } from "@ctrl-k/lapis"

const FRUIT = ["Apple", "Pear"]
const OPTIONS = FRUIT.map((value) => ({ value, label: value }))
const FORM_VALUES = { CheckboxField: false, SwitchField: false, SliderField: 20 }

function InForm({ name, children }) {
  const form = useForm({ defaultValues: { value: FORM_VALUES[name] ?? "Apple" } })
  return <form.AppForm><form.AppField name="value" children={(field) => children(field, form)} /></form.AppForm>
}

function ToastBody({ children }) {
  const { toasts, add } = useToastManager()
  React.useEffect(() => void add({ id: "toast", title: "Saved", timeout: 0 }), [])
  return (
    <ToastViewport className="relative inset-auto h-20">
      {toasts.map((toast) => <Toast key={toast.id} toast={toast} className="[transform:none] [transition:none]"><ToastContent>{children}</ToastContent></Toast>)}
    </ToastViewport>
  )
}

function InToast({ children }) {
  const [manager] = React.useState(createToastManager)
  return <ToastProvider toastManager={manager}><ToastBody>{children}</ToastBody></ToastProvider>
}

const CELLS = {
${Object.entries(cells)
  .map(([name, { jsx }]) => `  ${JSON.stringify(name)}: ({ name, own, self, dim, act }) => (${jsx}),`)
  .join("\n")}
}

// Their popup is the cell, which their JSX marks itself.
const POPUPS = ${JSON.stringify(Object.keys(cells).filter((name) => cells[name].popup))}

function Cell({ name, disabled, dimmed }) {
  const [clicks, setClicks] = React.useState(0)
  const act = () => setClicks((n) => n + 1)
  const own = disabled ? { disabled: true } : {}
  return (
    <div data-cell={POPUPS.includes(name) ? undefined : name} data-clicks={clicks} className="w-full">
      {CELLS[name]({ name, own, self: { ...own, onClick: act }, dim: dimmed ? { "data-disabled": true } : {}, act })}
    </div>
  )
}

export default function App() {
  const [mode, setMode] = React.useState("none")
  const [only, setOnly] = React.useState("")
  return (
    <main className="flex w-full max-w-md flex-col gap-4">
      <h1>Disabled</h1>
      {["none", "enabled", "own", "fieldset"].map((name) => <button key={name} data-set-mode={name} onClick={() => setMode(name)}>{name}</button>)}
      <input data-only aria-label="Only" onChange={(event) => setOnly(event.target.value)} />
      <button>Before</button>
      {mode !== "none" && (
        <FieldSet key={mode} data-mode={mode} disabled={mode === "fieldset"}>
          {Object.keys(CELLS).filter((name) => !only || name === only).map((name) => (
            <Cell key={name} name={name} disabled={mode === "own"} dimmed={mode !== "enabled"} />
          ))}
        </FieldSet>
      )}
      <button>After</button>
    </main>
  )
}
`;
}
