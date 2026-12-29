import { useRef, useState } from "react"
import { FileTextIcon, GlobeIcon, ImageIcon, TelescopeIcon, XIcon } from "lucide-react"

import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@ctrl-k/lapis-react/components/attachment"
import {
  PromptInput,
  PromptInputAttachButton,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputHint,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  PromptSuggestion,
  PromptSuggestions,
  type PromptInputStatus,
} from "@ctrl-k/lapis-react/components/prompt-input"
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"

import { control, defineComponent, defineScenario, expr, indent, jsx, nd } from "../define"

/** Shows the last sent prompt in a polite live region (demo only). */
function SentNote({ text }: { text: string | null }) {
  return (
    <p aria-live="polite" className="text-sm text-muted-foreground empty:sr-only">
      {text ? `Sent: “${text}”` : ""}
    </p>
  )
}

const STATUSES = ["ready", "submitted", "streaming", "error"] as const

/* ------------------------------------------------------------------ */
/* default                                                             */
/* ------------------------------------------------------------------ */

interface ComposerProps {
  status: PromptInputStatus
  disabled: boolean
  disabledReason: string
  submitOnEnter: boolean
  showHint: boolean
  placeholder: string
}

function ComposerDemo(p: ComposerProps) {
  const [sent, setSent] = useState<string | null>(null)
  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
      <PromptInput
        aria-label="Chat composer"
        status={p.status}
        onStop={() => setSent(null)}
        disabled={p.disabled}
        disabledReason={p.disabledReason || undefined}
        submitOnEnter={p.submitOnEnter}
        onSubmit={(text) => setSent(text)}
      >
        <PromptInputTextarea placeholder={p.placeholder} />
        <PromptInputFooter>
          <PromptInputTools>
            <PromptInputAttachButton onFiles={() => {}} />
            {p.showHint && <PromptInputHint />}
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputFooter>
      </PromptInput>
      <SentNote text={sent} />
    </div>
  )
}

function composerCode(p: ComposerProps) {
  return jsx(
    "PromptInput",
    {
      "aria-label": "Chat composer",
      status: nd(p.status, "ready"),
      onStop: expr("stopResponse"),
      disabled: p.disabled,
      disabledReason: p.disabled && p.disabledReason ? p.disabledReason : undefined,
      submitOnEnter: p.submitOnEnter ? undefined : expr("false"),
      onSubmit: expr("(text) => sendMessage(text)"),
    },
    [
      jsx("PromptInputTextarea", { placeholder: nd(p.placeholder, "Ask anything") }),
      jsx("PromptInputFooter", {}, [
        jsx("PromptInputTools", {}, [
          jsx("PromptInputAttachButton", { onFiles: expr("addFiles") }),
          p.showHint ? "<PromptInputHint />" : null,
        ]),
        "<PromptInputSubmit />",
      ]),
    ]
  )
}

/* ------------------------------------------------------------------ */
/* with-attachments                                                    */
/* ------------------------------------------------------------------ */

type UploadState = "done" | "uploading" | "error"

const UPLOAD_TEXT: Record<UploadState, string> = {
  done: "PNG · 840 KB",
  uploading: "Uploading…",
  error: "Upload failed. Remove it and try again.",
}

interface AttachmentsProps {
  uploadState: UploadState
  showModes: boolean
}

function AttachmentsDemo({ uploadState, showModes }: AttachmentsProps) {
  const [files, setFiles] = useState(["q3-report.pdf", "dashboard.png"])
  const [sent, setSent] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  return (
    <div className="flex w-full max-w-xl flex-col gap-2">
      <PromptInput aria-label="Chat composer" onSubmit={(text) => setSent(text)}>
        {files.length > 0 && (
          <PromptInputHeader>
            <AttachmentGroup role="group" aria-label="Attachments">
              {files.map((file, index) => {
                const isImage = file.endsWith(".png")
                const state = isImage ? uploadState : "done"
                return (
                  <Attachment key={file} size="sm" state={state}>
                    <AttachmentMedia>{isImage ? <ImageIcon aria-hidden="true" /> : <FileTextIcon aria-hidden="true" />}</AttachmentMedia>
                    <AttachmentContent>
                      <AttachmentTitle>{file}</AttachmentTitle>
                      <AttachmentDescription>{isImage ? UPLOAD_TEXT[state] : "PDF · 2.4 MB"}</AttachmentDescription>
                    </AttachmentContent>
                    <AttachmentActions>
                      <AttachmentAction
                        aria-label={`Remove ${file}`}
                        onClick={(event) => {
                          // This button unmounts: focus the next remove button, or the textarea after the last one.
                          const buttons = event.currentTarget.closest("[role=group]")?.querySelectorAll("button")
                          ;(buttons?.[index + 1] ?? buttons?.[index - 1] ?? textareaRef.current)?.focus()
                          setFiles((all) => all.filter((f) => f !== file))
                        }}
                      >
                        <XIcon />
                      </AttachmentAction>
                    </AttachmentActions>
                  </Attachment>
                )
              })}
            </AttachmentGroup>
          </PromptInputHeader>
        )}
        <PromptInputTextarea ref={textareaRef} placeholder="Ask about your files" />
        <PromptInputFooter>
          <PromptInputTools>
            <PromptInputAttachButton
              onFiles={(added) => setFiles((all) => [...all, ...added.map((f) => f.name)])}
            />
            {showModes && (
              <ToggleGroup aria-label="Modes" multiple size="sm" variant="outline" spacing={1}>
                <ToggleGroupItem value="web">
                  <GlobeIcon data-icon="inline-start" />
                  Search web
                </ToggleGroupItem>
                <ToggleGroupItem value="research">
                  <TelescopeIcon data-icon="inline-start" />
                  Deep research
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputFooter>
      </PromptInput>
      <SentNote text={sent} />
    </div>
  )
}

function attachmentsCode({ uploadState, showModes }: AttachmentsProps) {
  const modes = showModes
    ? `
          <ToggleGroup aria-label="Modes" multiple size="sm" variant="outline" spacing={1}>
            <ToggleGroupItem value="web">
              <GlobeIcon data-icon="inline-start" />
              Search web
            </ToggleGroupItem>
            <ToggleGroupItem value="research">
              <TelescopeIcon data-icon="inline-start" />
              Deep research
            </ToggleGroupItem>
          </ToggleGroup>`
    : ""
  return `// files: { name: string; state: "done" | "uploading" | "error"; detail: string }[]
// e.g. { name: "dashboard.png", state: ${JSON.stringify(uploadState)}, detail: ${JSON.stringify(UPLOAD_TEXT[uploadState])} }
// textareaRef: useRef<HTMLTextAreaElement>(null)
<PromptInput aria-label="Chat composer" onSubmit={(text) => sendMessage(text, files)}>
  {files.length > 0 && (
    <PromptInputHeader>
      <AttachmentGroup role="group" aria-label="Attachments">
        {files.map((file, index) => (
          <Attachment key={file.name} size="sm" state={file.state}>
            <AttachmentMedia>
              <FileTextIcon aria-hidden="true" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{file.name}</AttachmentTitle>
              {/* The state as text: the shimmer is visual only. */}
              <AttachmentDescription>{file.detail}</AttachmentDescription>
            </AttachmentContent>
            <AttachmentActions>
              <AttachmentAction
                aria-label={\`Remove \${file.name}\`}
                onClick={(event) => {
                  // This button unmounts: focus the next remove button, or the textarea after the last one.
                  const buttons = event.currentTarget.closest("[role=group]")?.querySelectorAll("button")
                  ;(buttons?.[index + 1] ?? buttons?.[index - 1] ?? textareaRef.current)?.focus()
                  removeFile(file.name)
                }}
              >
                <XIcon />
              </AttachmentAction>
            </AttachmentActions>
          </Attachment>
        ))}
      </AttachmentGroup>
    </PromptInputHeader>
  )}
  <PromptInputTextarea ref={textareaRef} placeholder="Ask about your files" />
  <PromptInputFooter>
    <PromptInputTools>
      <PromptInputAttachButton onFiles={addFiles} />${modes}
    </PromptInputTools>
    <PromptInputSubmit />
  </PromptInputFooter>
</PromptInput>`
}

/* ------------------------------------------------------------------ */
/* with-suggestions                                                    */
/* ------------------------------------------------------------------ */

const SUGGESTIONS = [
  "Summarise this week's support tickets",
  "Draft a release note for v2.4",
  "Explain the churn spike in March",
]

interface SuggestionsProps {
  label: string
  placement: "above" | "below"
}

function SuggestionsDemo({ label, placement }: SuggestionsProps) {
  const [value, setValue] = useState("")
  const [sent, setSent] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const suggestions = (
    <PromptSuggestions label={label}>
      {SUGGESTIONS.map((s) => (
        <PromptSuggestion
          key={s}
          onSelect={(prompt) => {
            setValue(prompt)
            textareaRef.current?.focus()
          }}
        >
          {s}
        </PromptSuggestion>
      ))}
    </PromptSuggestions>
  )
  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      {placement === "above" && suggestions}
      <PromptInput
        aria-label="Chat composer"
        value={value}
        onValueChange={setValue}
        onSubmit={(text) => {
          setSent(text)
          setValue("")
        }}
      >
        <PromptInputTextarea ref={textareaRef} />
        <PromptInputFooter>
          <PromptInputTools>
            <PromptInputHint />
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputFooter>
      </PromptInput>
      {placement === "below" && suggestions}
      <SentNote text={sent} />
    </div>
  )
}

function suggestionsCode({ label, placement }: SuggestionsProps) {
  const chips = jsx("PromptSuggestions", { label: nd(label, "Suggestions") }, [
    `{suggestions.map((s) => (
  <PromptSuggestion
    key={s}
    onSelect={(prompt) => {
      setValue(prompt)
      textareaRef.current?.focus()
    }}
  >
    {s}
  </PromptSuggestion>
))}`,
  ])
  const composer = `<PromptInput
  aria-label="Chat composer"
  value={value}
  onValueChange={setValue}
  onSubmit={(text) => {
    sendMessage(text)
    setValue("")
  }}
>
  <PromptInputTextarea ref={textareaRef} />
  <PromptInputFooter>
    <PromptInputTools>
      <PromptInputHint />
    </PromptInputTools>
    <PromptInputSubmit />
  </PromptInputFooter>
</PromptInput>`
  const body = placement === "above" ? `${chips}\n${composer}` : `${composer}\n${chips}`
  return `const [value, setValue] = useState("")
const textareaRef = useRef<HTMLTextAreaElement>(null)

return (
  <div className="flex flex-col gap-3">
${indent(body, 2)}
  </div>
)`
}

/* ------------------------------------------------------------------ */
/* Doc                                                                 */
/* ------------------------------------------------------------------ */

export const promptInputDoc = defineComponent({
  slug: "prompt-input",
  name: "Prompt input",
  description: "Chat composer: a labelled textarea with Send/Stop, attachments, tools and suggestion chips.",
  category: "Chat",
  tags: ["ai", "chat", "composer", "prompt", "textarea", "send", "stop", "attachments", "suggestions"],
  importPath: "@ctrl-k/lapis",
  subpath: "prompt-input",
  imports: [
    "PromptInput",
    "PromptInputTextarea",
    "PromptInputHeader",
    "PromptInputFooter",
    "PromptInputTools",
    "PromptInputButton",
    "PromptInputAttachButton",
    "PromptInputSubmit",
    "PromptInputHint",
    "PromptSuggestions",
    "PromptSuggestion",
  ],
  usage: [
    "`PromptInput` is a `<form>` around an `InputGroup`. Compose `PromptInputTextarea`, then `PromptInputFooter` with `PromptInputTools` on the left and `PromptInputSubmit` on the right.",
    "The draft is uncontrolled by default (`defaultValue`) and cleared after `onSubmit(text)`. Return `false` from `onSubmit` to keep the draft, for example when the request could not be sent. Use `value` / `onValueChange` to control it (then clear it yourself).",
    "Drive `status` from your request: `submitted` and `streaming` are pending, so Send turns into Stop and Enter no longer sends. Pass `onStop`; without it Stop is shown but `aria-disabled`. `error` behaves like `ready` and keeps the draft.",
    "Always keep the visible Send button. Enter to send is a shortcut, not the only way. Show the shortcut with `PromptInputHint`, or render it with `className=\"sr-only\"`.",
    "When the composer is unavailable, set `disabled` and say why with `disabledReason` (\"Daily limit reached. Resets at 09:00.\").",
    "Put attachments in `PromptInputHeader` as shadcn `Attachment` chips inside an `AttachmentGroup`. Show the upload state as text in `AttachmentDescription` and name each remove button after its file. `PromptInputAttachButton` is the keyboard alternative to drag and drop.",
    "Mode chips (\"Search web\") go in `PromptInputTools` as a `ToggleGroup`; a model picker as a `Select`. Use `PromptInputButton` for other tool buttons, with an `aria-label` when icon-only.",
    "`PromptSuggestions` is a labelled group of `PromptSuggestion` buttons. `onSelect(prompt)` hands you the text: fill the draft and move focus to the textarea rather than sending straight away.",
    "Write a placeholder that sets scope (\"Ask about your files\"). It is not a label: `PromptInputTextarea` has its own `label` (default \"Message\").",
  ],
  anatomy: [
    { name: "PromptInput", description: "`<form noValidate>` with the draft, `status`, `onSubmit` and `onStop`. Renders `disabledReason` under the group." },
    { name: "PromptInputHeader", description: "Row above the textarea for attachments." },
    { name: "PromptInputTextarea", description: "Auto-growing draft field (max 12rem). Named by `label`; Enter sends." },
    { name: "PromptInputFooter", description: "Bottom row: tools on the left, submit on the right." },
    { name: "PromptInputTools", description: "Attach button, mode toggles, model select, hint." },
    { name: "PromptInputButton", description: "Ghost tool button (`InputGroupButton`)." },
    { name: "PromptInputAttachButton", description: "Paperclip button that opens a hidden file input and calls `onFiles(files)`. Named \"Attach files\"." },
    { name: "PromptInputSubmit", description: "Send (arrow) when ready, Stop (square) while pending. One button, swapped in place." },
    { name: "PromptInputHint", description: "Keyboard hint with `Kbd`, linked to the textarea by `aria-describedby`. Hidden below `sm` but still read." },
    { name: "PromptSuggestions / PromptSuggestion", description: "`role=\"group\"` of outline chip buttons that call `onSelect(prompt)`." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Composer",
      description: "Textarea, attach button, keyboard hint and Send. Set the status to `streaming` to see Stop take Send's place.",
      controls: [
        control.select("status", "Status", STATUSES, "ready", {
          description: "Request state. `submitted` and `streaming` show Stop and block Enter; `error` keeps the draft.",
          propType: `"ready" | "submitted" | "streaming" | "error"`,
        }),
        control.boolean("disabled", "Disabled", false, {
          description: "Disables the textarea and the attach button.",
        }),
        control.text("disabledReason", "Disabled reason", "Daily limit reached. Resets at 09:00.", {
          description: "Shown under the composer while `disabled`, and linked to the textarea with `aria-describedby`.",
          propType: "ReactNode",
        }),
        control.boolean("submitOnEnter", "Enter sends", true, {
          description: "Enter sends and Shift+Enter adds a newline. Off: Enter always adds a newline.",
        }),
        control.boolean("showHint", "Keyboard hint", true, {
          description: "Demo only: renders `PromptInputHint` in the tools row.",
          propType: "—",
        }),
        control.text("placeholder", "Placeholder", "Ask anything", {
          description: "`PromptInputTextarea` placeholder. Sets scope; it is not the label.",
          propType: "string",
        }),
      ],
      render: (p) => <ComposerDemo {...p} />,
      code: (p) => composerCode(p),
    }),
    defineScenario({
      id: "with-attachments",
      name: "With attachments and modes",
      description: "Attachment chips in the header with named remove buttons, and a ToggleGroup of modes in the tools row.",
      controls: [
        control.select("uploadState", "Image upload state", ["done", "uploading", "error"] as const, "done", {
          description: "Demo only: `state` of the image attachment. The state is also written in `AttachmentDescription`.",
          propType: `"idle" | "uploading" | "processing" | "error" | "done"`,
        }),
        control.boolean("showModes", "Mode toggles", true, {
          description: "Demo only: a multi-select `ToggleGroup` with \"Search web\" and \"Deep research\".",
          propType: "—",
        }),
      ],
      render: (p) => <AttachmentsDemo key={p.uploadState} {...p} />,
      code: (p) => attachmentsCode(p),
    }),
    defineScenario({
      id: "with-suggestions",
      name: "With suggestions",
      description: "Suggestion chips fill a controlled draft and move focus to the textarea; nothing is sent until the user presses Send.",
      controls: [
        control.text("label", "Group label", "Suggestions", {
          description: "Accessible name of the `PromptSuggestions` group.",
          propType: "string",
        }),
        control.select("placement", "Placement", ["above", "below"] as const, "below", {
          description: "Demo only: render the chips above or below the composer.",
          propType: "—",
        }),
      ],
      render: (p) => <SuggestionsDemo {...p} />,
      code: (p) => suggestionsCode(p),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Enter", action: "Sends the draft (when `submitOnEnter`, the default). Ignored during IME composition, and while a response is pending." },
      { key: "Shift + Enter", action: "Inserts a newline." },
      { key: "Tab", action: "Moves from the textarea through the tools to Send / Stop. Send stays in the tab order even when the draft is empty." },
      { key: "Space / Enter (on Stop)", action: "Stops the pending response. Focus stays on the button as it turns back into Send." },
    ],
    aria: [
      "The textarea is named by `label` (default \"Message\") through `aria-label`; the placeholder is not used as a name.",
      "`PromptInputHint` and `disabledReason` are linked to the textarea with `aria-describedby`, so the shortcut and the reason are read on focus.",
      "`PromptInputSubmit` is named \"Send message\", and \"Stop generating\" while pending (`sendLabel` / `stopLabel`). It is one element swapped in place, so focus is not lost.",
      "An empty draft sets `aria-disabled=\"true\"` on Send instead of `disabled`, so the button stays focusable and discoverable. Stop is `aria-disabled` when no `onStop` is given.",
      "`PromptInputAttachButton` is named \"Attach files\"; its file input is hidden and out of the tab order.",
      "`PromptSuggestions` is `role=\"group\"` with an `aria-label` (default \"Suggestions\"); each chip is a real `<button>`.",
      "Focus stays in the textarea after sending, and nothing moves focus when a response arrives.",
    ],
    notes: [
      "WCAG 2.1.1 Keyboard: every action (send, stop, attach, choose a suggestion) is a button; Enter to send is only a shortcut.",
      "WCAG 2.2.2 Pause, Stop, Hide: Stop is visible and focusable for the whole time a response is streaming.",
      "WCAG 3.3.2 Labels or Instructions: the textarea has a name, and the Enter / Shift+Enter behaviour is described with `PromptInputHint`.",
      "WCAG 2.4.3 Focus Order: Send and Stop swap in place, and focus remains in the composer after sending. Removing an attachment removes its button, so move focus to the next remove button, or to the textarea after the last one.",
      "WCAG 4.1.3 Status Messages: announce the response's start and end with `ChatStatus`, not from the composer. Keep the draft when a request fails.",
      "Name remove buttons after their file (\"Remove q3-report.pdf\") and write upload state as text; the attachment shimmer is visual only.",
    ],
  },
})
