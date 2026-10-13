import { useEffect, useRef, useState } from "react"
import { FileSpreadsheetIcon, PanelLeftIcon, SparklesIcon } from "lucide-react"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { AiNotice } from "@ctrl-k/lapis-react/components/ai-notice"
import { Attachment, AttachmentContent, AttachmentDescription, AttachmentGroup, AttachmentMedia, AttachmentTitle } from "@ctrl-k/lapis-react/components/attachment"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import { ChatStatus, type ChatStatusValue } from "@ctrl-k/lapis-react/components/chat-status"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@ctrl-k/lapis-react/components/empty"
import { Field, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Message, MessageContent } from "@ctrl-k/lapis-react/components/message"
import { MessageActions, MessageCopyAction, MessageRegenerateAction } from "@ctrl-k/lapis-react/components/message-actions"
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@ctrl-k/lapis-react/components/message-scroller"
import { PromptInput, PromptInputFooter, PromptInputHint, PromptInputSubmit, PromptInputTextarea, PromptInputTools, PromptSuggestion, PromptSuggestions, type PromptInputStatus } from "@ctrl-k/lapis-react/components/prompt-input"
import { ResponseFeedback } from "@ctrl-k/lapis-react/components/response-feedback"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@ctrl-k/lapis-react/components/sheet"
import { Switch } from "@ctrl-k/lapis-react/components/switch"

type Msg = {
  id: string
  role: "user" | "assistant" | "system" | "tool"
  text: string
  status?: "pending" | "streaming" | "done"
  name?: string
  file?: { name: string; size: string }
}

const CONVERSATIONS = [
  { id: "conversion", title: "June conversion drop", preview: "Two products explain most of it…", time: "10:42" },
  { id: "supplier", title: "Email to a supplier", preview: "Here's a shorter version…", time: "Yesterday" },
  { id: "holiday", title: "Holiday stock plan", preview: "No messages yet", time: "Mon" },
]

const INITIAL: Record<string, Msg[]> = {
  conversion: [
    { id: "c1", role: "system", text: "Today" },
    { id: "c2", role: "user", text: "Here's the June export. Why did conversion drop?", file: { name: "sales-june-2026.csv", size: "CSV · 412 KB" } },
    { id: "c3", role: "tool", name: "analyze_sales", text: 'analyze_sales({ file: "sales-june-2026.csv", by: "product" }) returned 48 rows' },
    {
      id: "c4",
      role: "assistant",
      text: "Conversion fell from 3.72% to 3.42%. Two products explain most of it: the Linen Throw went out of stock on June 9, and the Oak Side Table's price rose 18% on June 14. Visits held steady, so traffic isn't the cause.",
    },
  ],
  supplier: [
    { id: "s1", role: "user", text: "Write a short email asking Fernwood to restock the Linen Throw." },
    { id: "s2", role: "assistant", text: "Hi Maya, could you send 120 more Linen Throws in Sand by June 30? We sold out on June 9 and have 64 back-orders. Thanks, Olivia" },
  ],
  holiday: [],
}

const SUGGESTIONS = ["Which customers were affected?", "Compare with May", "Draft a restock plan"]
const REPLIES = [
  "64 customers had the Linen Throw in their cart when it sold out; 41 of them left without buying another item. A back-in-stock email to them is the fastest win.",
  "May converted at 3.72% with similar traffic. The gap opens on June 9, the day the Linen Throw sold out, and widens after the Oak Side Table price change.",
  "Reorder 120 Linen Throws now, review the Oak Side Table price this week, and add a low-stock alert at 20 units for your top 10 products.",
]

export default function AssistantExample() {
  const [active, setActive] = useState("conversion")
  const [threads, setThreads] = useState(INITIAL)
  const [draft, setDraft] = useState("")
  const [status, setStatus] = useState<PromptInputStatus>("ready")
  const [announce, setAnnounce] = useState<ChatStatusValue>("idle")
  const [stream, setStream] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const replyCount = useRef(0)
  const messages = threads[active] ?? []
  const pending = status === "submitted" || status === "streaming"
  const conversation = CONVERSATIONS.find((c) => c.id === active)!

  useEffect(() => () => clearInterval(timer.current ?? undefined), [])

  const update = (id: string, patch: Partial<Msg>) =>
    setThreads((prev) => ({ ...prev, [active]: prev[active].map((m) => (m.id === id ? { ...m, ...patch } : m)) }))

  const finish = (value: ChatStatusValue) => {
    clearInterval(timer.current ?? undefined)
    timer.current = null
    setStatus("ready")
    setAnnounce(value)
  }

  const send = (text: string) => {
    const id = `r${Date.now()}`
    const reply = REPLIES[replyCount.current++ % REPLIES.length]
    setThreads((prev) => ({
      ...prev,
      [active]: [...prev[active], { id: `${id}u`, role: "user", text }, { id, role: "assistant", text: "", status: "pending" }],
    }))
    setDraft("")
    setStatus("submitted")
    setAnnounce("submitted")
    const words = reply.split(" ")
    let shown = 0
    timer.current = setInterval(() => {
      shown = stream ? shown + 3 : words.length
      const done = shown >= words.length
      update(id, { text: words.slice(0, shown).join(" "), status: done ? "done" : "streaming" })
      if (done) finish("done")
      else setStatus("streaming")
    }, stream ? 120 : 700)
  }

  const stop = () => {
    setThreads((prev) => ({
      ...prev,
      [active]: prev[active].map((m) =>
        m.status === "pending" || m.status === "streaming" ? { ...m, status: "done", text: m.text ? `${m.text}…` : "Stopped before a reply was ready." } : m
      ),
    }))
    finish("stopped")
  }

  const list = (
    <nav aria-label="Conversations" className="flex flex-col gap-1">
      {CONVERSATIONS.map((c) => (
        <Button
          key={c.id}
          variant={c.id === active ? "secondary" : "ghost"}
          aria-current={c.id === active ? "page" : undefined}
          disabled={pending}
          className="h-auto w-full flex-col items-start"
          onClick={() => {
            setActive(c.id)
            setListOpen(false)
          }}
        >
          <span className="flex w-full items-center justify-between gap-2">
            <span className="truncate">{c.title}</span>
            <span className="shrink-0 text-xs font-normal">{c.time}</span>
          </span>
          <span className="w-full truncate text-start text-xs font-normal">{c.preview}</span>
        </Button>
      ))}
    </nav>
  )

  return (
    <div className="flex h-full min-h-128">
      <aside className="hidden w-72 shrink-0 flex-col gap-3 border-r bg-sidebar p-3 text-sidebar-foreground md:flex">
        <h2 className="px-1 py-1.5 font-heading text-sm font-semibold">Conversations</h2>
        {list}
      </aside>

      <section aria-labelledby="chat-title" className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2 sm:px-4">
          <Sheet open={listOpen} onOpenChange={setListOpen}>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Show conversations" />}>
              <PanelLeftIcon />
            </SheetTrigger>
            <SheetContent side="left" className="w-80">
              <SheetHeader>
                <SheetTitle>Conversations</SheetTitle>
                <SheetDescription>Your chats with the store assistant</SheetDescription>
              </SheetHeader>
              <div className="px-4">{list}</div>
            </SheetContent>
          </Sheet>
          <div className="flex min-w-48 flex-1 basis-0 items-center gap-2">
            <h1 id="chat-title" className="truncate font-heading text-base font-semibold">{conversation.title}</h1>
            <AiLabel explainer="Answers come from your store's orders, products and analytics. The assistant can't see payment details.">AI assistant</AiLabel>
          </div>
          <Field orientation="horizontal" className="w-auto">
            <Switch id="assistant-stream" checked={stream} onCheckedChange={setStream} />
            <FieldLabel htmlFor="assistant-stream">Stream replies</FieldLabel>
          </Field>
        </header>

        <MessageScrollerProvider autoScroll defaultScrollPosition="end">
          <div className="flex min-h-0 flex-1 flex-col px-4">
            <MessageScroller className="min-h-0 flex-1">
              <MessageScrollerViewport aria-label="Conversation">
                <MessageScrollerContent aria-live={pending ? "off" : undefined} className="mx-auto my-6 w-full max-w-3xl">
                  {messages.length === 0 ? (
                    <MessageScrollerItem messageId="empty">
                      <Empty>
                        <EmptyHeader>
                          <EmptyMedia variant="icon">
                            <SparklesIcon />
                          </EmptyMedia>
                          <EmptyTitle>Ask about your store</EmptyTitle>
                          <EmptyDescription>Sales trends, stock levels and drafts for customers or suppliers.</EmptyDescription>
                        </EmptyHeader>
                      </Empty>
                    </MessageScrollerItem>
                  ) : (
                    messages.map((m) => (
                      <MessageScrollerItem key={m.id} messageId={m.id} scrollAnchor={m.role === "user"}>
                        <div className="flex flex-col gap-2">
                          {m.file && (
                            <Message align="end">
                              <MessageContent>
                                <AttachmentGroup role="group" aria-label="Attached files">
                                  <Attachment size="sm">
                                    <AttachmentMedia>
                                      <FileSpreadsheetIcon aria-hidden="true" />
                                    </AttachmentMedia>
                                    <AttachmentContent>
                                      <AttachmentTitle>{m.file.name}</AttachmentTitle>
                                      <AttachmentDescription>{m.file.size}</AttachmentDescription>
                                    </AttachmentContent>
                                  </Attachment>
                                </AttachmentGroup>
                              </MessageContent>
                            </Message>
                          )}
                          <ChatMessage
                            role={m.role}
                            status={m.status}
                            name={m.role === "assistant" ? "Store assistant" : m.name}
                            pendingLabel="Reading your sales data…"
                            actions={
                              m.role === "assistant" && (m.status ?? "done") === "done" ? (
                                <div className="flex flex-wrap items-start gap-1">
                                  <MessageActions>
                                    <MessageCopyAction text={m.text} />
                                    <MessageRegenerateAction />
                                  </MessageActions>
                                  <ResponseFeedback />
                                </div>
                              ) : undefined
                            }
                          >
                            {m.text || undefined}
                          </ChatMessage>
                        </div>
                      </MessageScrollerItem>
                    ))
                  )}
                </MessageScrollerContent>
              </MessageScrollerViewport>
              <MessageScrollerButton />
            </MessageScroller>
          </div>
        </MessageScrollerProvider>

        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 p-3 sm:px-4">
          {!pending && (
            <PromptSuggestions label="Suggested questions">
              {SUGGESTIONS.map((s) => (
                <PromptSuggestion key={s} onSelect={setDraft}>
                  {s}
                </PromptSuggestion>
              ))}
            </PromptSuggestions>
          )}
          <PromptInput aria-label="Ask the store assistant" value={draft} onValueChange={setDraft} status={status} onSubmit={send} onStop={stop}>
            <PromptInputTextarea placeholder="Ask about sales, stock or customers" />
            <PromptInputFooter>
              <PromptInputTools>
                <PromptInputHint />
              </PromptInputTools>
              <PromptInputSubmit />
            </PromptInputFooter>
          </PromptInput>
          <AiNotice variant="inline">Answers can be wrong. Check figures before you act on them.</AiNotice>
        </div>
        <ChatStatus status={announce} />
      </section>
    </div>
  )
}
