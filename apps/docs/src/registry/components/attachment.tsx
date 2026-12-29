import { useRef, useState } from "react"
import { AlertCircleIcon, DownloadIcon, FileSpreadsheetIcon, FileTextIcon, RotateCwIcon, XIcon } from "lucide-react"

import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@ctrl-k/lapis-react/components/attachment"
import { Bubble, BubbleContent } from "@ctrl-k/lapis-react/components/bubble"
import { Message, MessageContent } from "@ctrl-k/lapis-react/components/message"

import { control, defineComponent, defineScenario, expr, jsx, nd } from "../define"

const STATES = ["done", "idle", "uploading", "processing", "error"] as const
type State = (typeof STATES)[number]

/** The state as text: the shimmer and the dashed or red border are visual only. */
const STATE_TEXT: Record<State, string> = {
  done: "PDF · 2.4 MB",
  idle: "Ready to upload · 2.4 MB",
  uploading: "Uploading… 60%",
  processing: "Reading the file…",
  error: "Upload failed. File is over 20 MB.",
}

/** A small, deterministic inline image (no network request). */
const CHART_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#e8eefc"/><rect x="7" y="22" width="6" height="11" fill="#3b5bdb"/><rect x="17" y="14" width="6" height="19" fill="#3b5bdb"/><rect x="27" y="8" width="6" height="25" fill="#3b5bdb"/></svg>`
  )

const state = control.select("state", "State", STATES, "done", {
  description:
    "`uploading` and `processing` shimmer the title, `error` uses a destructive border, `idle` a dashed one. Always write the state in `AttachmentDescription` too.",
  propType: `"idle" | "uploading" | "processing" | "error" | "done"`,
})
const size = control.select("size", "Size", ["default", "sm", "xs"] as const, "default", {
  description: "Density of the card.",
})
const orientation = control.select("orientation", "Orientation", ["horizontal", "vertical"] as const, "horizontal", {
  description: "`vertical` stacks the media above the text, for image grids.",
})

export const attachmentDoc = defineComponent({
  slug: "attachment",
  name: "Attachment",
  description: "A file or image attached to a message or a prompt, with its upload state and actions.",
  category: "Chat",
  tags: ["chat", "file", "upload", "image", "attachment", "prompt", "document", "progress"],
  importPath: "@ctrl-k/lapis",
  subpath: "attachment",
  imports: [
    "Attachment",
    "AttachmentGroup",
    "AttachmentMedia",
    "AttachmentContent",
    "AttachmentTitle",
    "AttachmentDescription",
    "AttachmentActions",
    "AttachmentAction",
    "AttachmentTrigger",
  ],
  usage: [
    "Use Attachment for files in a composer (`PromptInputHeader`) and in sent messages, instead of a Card or a custom chip.",
    "Wire `state` to the real upload status rather than adding your own spinner. `uploading` and `processing` shimmer the title automatically.",
    "Write the state in `AttachmentDescription` as well (\"Uploading… 60%\", \"Upload failed. File is over 20 MB.\"). The shimmer and the border colour are visual only.",
    "Name every icon action after its file: \"Remove q3-report.pdf\", \"Download q3-report.pdf\". Several \"Remove\" buttons in a row are indistinguishable to a screen reader.",
    "When a file is removed, move focus to the next file's Remove button, or the previous one, or the group when none are left.",
    "Lay out several attachments with `AttachmentGroup`, a horizontally scrolling row. Give it `role=\"group\"` and an `aria-label` when it has more than one item.",
    "Use `AttachmentTrigger` to make the whole card open a preview. It covers the card, so give it an `aria-label`; `AttachmentActions` stay clickable above it.",
    "Say before sending where a file goes (\"This file will be sent to the model\"), in an `AiNotice` or the composer hint.",
  ],
  anatomy: [
    { name: "AttachmentGroup", description: "Optional scrolling row of attachments with edge fades." },
    { name: "Attachment", description: "Root card. `state`, `size` and `orientation` are exposed as `data-*` attributes." },
    { name: "AttachmentMedia", description: "`icon` (default) square for a file icon, or `image` for a thumbnail `img`." },
    { name: "AttachmentContent", description: "Holds the title and description." },
    { name: "AttachmentTitle", description: "File name, truncated. Shimmers while uploading or processing." },
    { name: "AttachmentDescription", description: "Type, size or state as text. Wraps instead of truncating, so errors stay readable." },
    { name: "AttachmentActions / AttachmentAction", description: "Ghost `icon-xs` buttons, e.g. remove, retry, download." },
    { name: "AttachmentTrigger", description: "Optional full-card button for opening a preview." },
  ],
  scenarios: [
    defineScenario({
      id: "default",
      name: "Attachment",
      description: "A file card in each upload state. The state is written out under the name.",
      controls: [
        state,
        size,
        orientation,
        control.text("title", "File name", "q3-report.pdf", {
          description: "Content of `AttachmentTitle`.",
          propType: "ReactNode",
        }),
      ],
      render: (p) => (
        <Attachment state={p.state} size={p.size} orientation={p.orientation}>
          <AttachmentMedia>{p.state === "error" ? <AlertCircleIcon aria-hidden="true" /> : <FileTextIcon aria-hidden="true" />}</AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{p.title}</AttachmentTitle>
            <AttachmentDescription>{STATE_TEXT[p.state]}</AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions>
            <AttachmentAction aria-label={`Remove ${p.title}`}>
              <XIcon />
            </AttachmentAction>
          </AttachmentActions>
        </Attachment>
      ),
      code: (p) =>
        jsx(
          "Attachment",
          {
            state: nd<string>(p.state, "done"),
            size: nd<string>(p.size, "default"),
            orientation: nd<string>(p.orientation, "horizontal"),
          },
          [
            jsx("AttachmentMedia", {}, p.state === "error" ? `<AlertCircleIcon aria-hidden="true" />` : `<FileTextIcon aria-hidden="true" />`),
            jsx("AttachmentContent", {}, [
              jsx("AttachmentTitle", {}, p.title),
              jsx("AttachmentDescription", {}, STATE_TEXT[p.state]),
            ]),
            jsx(
              "AttachmentActions",
              {},
              jsx("AttachmentAction", { "aria-label": `Remove ${p.title}`, onClick: expr("remove") }, "<XIcon />")
            ),
          ]
        ),
    }),
    defineScenario({
      id: "group",
      name: "Group in a composer",
      description:
        "Several files in an `AttachmentGroup`: one done, one uploading, one failed with Retry. Remove buttons are named after their file, and removing one moves focus to its neighbour.",
      controls: [
        control.select("groupSize", "Size", ["default", "sm", "xs"] as const, "sm", {
          description: "`size` of each attachment.",
          propType: `"default" | "sm" | "xs"`,
        }),
      ],
      render: (p) => <GroupDemo size={p.groupSize} />,
      code: (p) => groupCode(p.groupSize),
    }),
    defineScenario({
      id: "image",
      name: "Image and preview",
      description:
        "An image thumbnail with `AttachmentMedia variant=\"image\"`, and an `AttachmentTrigger` that opens a preview. Download stays clickable above the trigger.",
      controls: [
        orientation,
        control.boolean("trigger", "Clickable card", true, {
          description: "Adds an `AttachmentTrigger` covering the card.",
          propType: "—",
        }),
      ],
      render: (p) => <ImageDemo orientation={p.orientation} trigger={p.trigger} />,
      code: (p) =>
        jsx("Attachment", { orientation: nd<string>(p.orientation, "horizontal") }, [
          p.trigger ? jsx("AttachmentTrigger", { "aria-label": "Preview revenue-chart.png", onClick: expr("openPreview") }) : null,
          jsx("AttachmentMedia", { variant: "image" }, `<img src={thumbnailUrl} alt="" />`),
          jsx("AttachmentContent", {}, [
            jsx("AttachmentTitle", {}, "revenue-chart.png"),
            jsx("AttachmentDescription", {}, "PNG · 640 KB"),
          ]),
          jsx(
            "AttachmentActions",
            {},
            jsx("AttachmentAction", { "aria-label": "Download revenue-chart.png", onClick: expr("download") }, "<DownloadIcon />")
          ),
        ]),
    }),
    defineScenario({
      id: "in-message",
      name: "In a sent message",
      description: "Attachments sent with a user message sit above the bubble inside `MessageContent`.",
      controls: [
        control.text("text", "Message", "Can you compare these two quarters?", {
          description: "Text of the user's bubble.",
          propType: "—",
        }),
      ],
      render: (p) => (
        <div className="w-full max-w-md">
          <Message align="end">
            <MessageContent>
              <AttachmentGroup role="group" aria-label="Attached files">
                <Attachment size="sm">
                  <AttachmentMedia>
                    <FileSpreadsheetIcon aria-hidden="true" />
                  </AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>q2-revenue.xlsx</AttachmentTitle>
                    <AttachmentDescription>Spreadsheet · 88 KB</AttachmentDescription>
                  </AttachmentContent>
                </Attachment>
                <Attachment size="sm">
                  <AttachmentMedia>
                    <FileSpreadsheetIcon aria-hidden="true" />
                  </AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>q3-revenue.xlsx</AttachmentTitle>
                    <AttachmentDescription>Spreadsheet · 92 KB</AttachmentDescription>
                  </AttachmentContent>
                </Attachment>
              </AttachmentGroup>
              <Bubble align="end">
                <BubbleContent>
                  <span className="sr-only">You said: </span>
                  {p.text}
                </BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
        </div>
      ),
      code: (p) =>
        jsx("Message", { align: "end" }, [
          jsx("MessageContent", {}, [
            jsx("AttachmentGroup", { role: "group", "aria-label": "Attached files" }, [
              `{files.map((file) => (
  <Attachment key={file.name} size="sm">
    <AttachmentMedia>
      <FileSpreadsheetIcon aria-hidden="true" />
    </AttachmentMedia>
    <AttachmentContent>
      <AttachmentTitle>{file.name}</AttachmentTitle>
      <AttachmentDescription>{file.detail}</AttachmentDescription>
    </AttachmentContent>
  </Attachment>
))}`,
            ]),
            jsx("Bubble", { align: "end" }, jsx("BubbleContent", {}, [`<span className="sr-only">You said: </span>`, p.text])),
          ]),
        ]),
    }),
  ],
  a11y: {
    keyboard: [
      { key: "Tab", action: "Moves to the `AttachmentTrigger` (if any), then to each action. The card itself is not focusable. An overflowing `AttachmentGroup` is a tab stop too, and tabbing to an off-screen action scrolls it into view." },
      { key: "ArrowLeft / ArrowRight", action: "Scrolls an overflowing `AttachmentGroup` when it has focus." },
      { key: "Enter / Space", action: "Activates the focused trigger or action." },
    ],
    aria: [
      "All parts are plain `<div>`/`<span>` elements; the card is read as its title and description.",
      "While `AttachmentGroup` overflows it has `tabindex=\"0\"` and `role=\"region\"` with the name \"Attachments\". Your own `role` and `aria-label` replace these.",
      "Upload state is exposed only through `data-state` and visual styles, so the description must say it in words. Announce completion or failure of a whole batch through a `role=\"status\"` (e.g. the chat's `ChatStatus` `message`) rather than making every card live.",
      "`AttachmentAction` is a Lapis Button; icon-only actions need an `aria-label` that includes the file name.",
      "`AttachmentTrigger` is a native `<button>` stretched over the card. Name it after the action and file (\"Preview revenue-chart.png\").",
      "Thumbnail images that only repeat the file name take `alt=\"\"`; give them real alt text when the picture itself matters.",
    ],
    notes: [
      "WCAG 1.4.1 Use of Color: the error border and the shimmer support the text, they don't replace it.",
      "WCAG 2.2.2 Pause, Stop, Hide: the title shimmer is static under `prefers-reduced-motion: reduce`.",
      "WCAG 2.4.3 Focus Order: removing a file unmounts the focused button. Move focus yourself, or it falls back to the top of the page.",
      "WCAG 2.4.6 Headings and Labels / 2.4.9 Link Purpose: unique action names per file (\"Remove dashboard.png\").",
      "WCAG 2.1.1 Keyboard: provide an attach button (`PromptInputAttachButton`) as well as drag and drop.",
      "WCAG 3.3.1 Error Identification: an `error` attachment says what failed and what to do (\"File is over 20 MB\").",
    ],
  },
})

/* ------------------------------------------------------------------ */
/* Demos                                                               */
/* ------------------------------------------------------------------ */

type Size = "default" | "sm" | "xs"

const GROUP_FILES: { name: string; state: State; detail: string }[] = [
  { name: "contract-2026.pdf", state: "done", detail: "PDF · 1.1 MB" },
  { name: "call-notes.txt", state: "uploading", detail: "Uploading… 40%" },
  { name: "scan-0042.tiff", state: "error", detail: "Upload failed. Try again." },
]

function GroupDemo({ size }: { size: Size }) {
  const [files, setFiles] = useState(GROUP_FILES)
  const groupRef = useRef<HTMLDivElement>(null)

  function remove(index: number) {
    // Move focus before the focused button unmounts: next file, previous file, then the group.
    const buttons = groupRef.current?.querySelectorAll<HTMLElement>("[data-remove]")
    const target = buttons?.[index + 1] ?? buttons?.[index - 1] ?? groupRef.current
    target?.focus()
    setFiles((all) => all.filter((_, i) => i !== index))
  }

  return (
    <div className="w-full max-w-lg">
      <AttachmentGroup ref={groupRef} tabIndex={-1} role="group" aria-label="Attachments">
        {files.map((file, index) => (
          <Attachment key={file.name} size={size} state={file.state}>
            <AttachmentMedia>
              {file.state === "error" ? <AlertCircleIcon aria-hidden="true" /> : <FileTextIcon aria-hidden="true" />}
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>{file.name}</AttachmentTitle>
              <AttachmentDescription>{file.detail}</AttachmentDescription>
            </AttachmentContent>
            <AttachmentActions>
              {file.state === "error" && (
                <AttachmentAction aria-label={`Retry ${file.name}`}>
                  <RotateCwIcon />
                </AttachmentAction>
              )}
              <AttachmentAction data-remove aria-label={`Remove ${file.name}`} onClick={() => remove(index)}>
                <XIcon />
              </AttachmentAction>
            </AttachmentActions>
          </Attachment>
        ))}
      </AttachmentGroup>
    </div>
  )
}

function groupCode(size: Size) {
  const sizeProp = size === "default" ? "" : ` size="${size}"`
  return `const groupRef = useRef<HTMLDivElement>(null)

function remove(index: number) {
  // Move focus before the focused button unmounts: next file, previous file, then the group.
  const buttons = groupRef.current?.querySelectorAll<HTMLElement>("[data-remove]")
  const target = buttons?.[index + 1] ?? buttons?.[index - 1] ?? groupRef.current
  target?.focus()
  setFiles((all) => all.filter((_, i) => i !== index))
}

<AttachmentGroup ref={groupRef} tabIndex={-1} role="group" aria-label="Attachments">
  {files.map((file, index) => (
    <Attachment key={file.name}${sizeProp} state={file.state}>
      <AttachmentMedia>
        <FileTextIcon aria-hidden="true" />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{file.name}</AttachmentTitle>
        {/* "Uploading… 40%", "Upload failed. Try again." */}
        <AttachmentDescription>{file.detail}</AttachmentDescription>
      </AttachmentContent>
      <AttachmentActions>
        {file.state === "error" && (
          <AttachmentAction aria-label={\`Retry \${file.name}\`} onClick={() => retry(file)}>
            <RotateCwIcon />
          </AttachmentAction>
        )}
        <AttachmentAction data-remove aria-label={\`Remove \${file.name}\`} onClick={() => remove(index)}>
          <XIcon />
        </AttachmentAction>
      </AttachmentActions>
    </Attachment>
  ))}
</AttachmentGroup>`
}

function ImageDemo({ orientation, trigger }: { orientation: "horizontal" | "vertical"; trigger: boolean }) {
  const [opened, setOpened] = useState(false)
  return (
    <div className="flex flex-col items-start gap-3">
      <Attachment orientation={orientation}>
        {trigger && <AttachmentTrigger aria-label="Preview revenue-chart.png" onClick={() => setOpened(true)} />}
        <AttachmentMedia variant="image">
          <img src={CHART_IMAGE} alt="" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>revenue-chart.png</AttachmentTitle>
          <AttachmentDescription>PNG · 640 KB</AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction aria-label="Download revenue-chart.png">
            <DownloadIcon />
          </AttachmentAction>
        </AttachmentActions>
      </Attachment>
      <p role="status" className="text-sm text-muted-foreground">
        {opened ? "Preview opened (demo)." : ""}
      </p>
    </div>
  )
}
