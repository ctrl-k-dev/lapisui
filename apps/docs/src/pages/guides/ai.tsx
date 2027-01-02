import { useState, type ReactNode } from "react"

import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label"
import { AiNotice } from "@ctrl-k/lapis-react/components/ai-notice"
import { AiPrefillField } from "@ctrl-k/lapis-react/components/ai-prefill-field"
import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message"
import { Code } from "@ctrl-k/lapis-react/components/code"
import { useForm } from "@ctrl-k/lapis-react/components/form"
import {
  MessageActions,
  MessageCopyAction,
  MessageRegenerateAction,
} from "@ctrl-k/lapis-react/components/message-actions"
import {
  PromptInput,
  PromptInputFooter,
  PromptInputHint,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@ctrl-k/lapis-react/components/prompt-input"
import { ResponseFeedback } from "@ctrl-k/lapis-react/components/response-feedback"
import { ButtonLink } from "@/components/button-link"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

/* ------------------------------------------------------------------ */
/* Live examples                                                       */
/* ------------------------------------------------------------------ */

/** A bordered stage for a live example, named by its caption. */
function Example({ id, caption, children }: { id: string; caption: string; children: ReactNode }) {
  return (
    <figure aria-labelledby={`${id}-caption`} className="flex flex-col gap-2">
      <div className="flex min-w-0 flex-col items-start gap-4 rounded-xl border bg-card p-4 text-card-foreground sm:p-6">
        {children}
      </div>
      <figcaption id={`${id}-caption`} className="text-xs text-muted-foreground">
        {caption}
      </figcaption>
    </figure>
  )
}

const ANSWER =
  "Two tickets report a duplicate charge after upgrading to the Team plan (#4821, #4830). Both happened during the 2 October billing run."

function MarkingExample() {
  return (
    <Example id="example-label" caption="An AiLabel with an explainer on a container, and the inline variant in a sentence.">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">Thread summary</span>
        <AiLabel explainer="Generated from the 12 messages in this thread. Check names and dates before forwarding.">
          Summarized by AI
        </AiLabel>
      </div>
      <p className="max-w-prose text-sm text-muted-foreground">
        Reply drafted from your last three emails with Dana. <AiLabel variant="inline">Drafted by AI</AiLabel>
      </p>
    </Example>
  )
}

function ConversationExample() {
  return (
    <Example
      id="example-chat"
      caption="ChatMessage adds the speaker in text and the AI label. Actions and feedback stay visible and in the tab order."
    >
      <div className="flex w-full flex-col gap-6">
        <ChatMessage role="user">Which billing tickets are still open?</ChatMessage>
        <ChatMessage
          role="assistant"
          name="Support assistant"
          actions={
            <div className="flex flex-wrap items-start gap-1">
              <MessageActions>
                <MessageCopyAction text={ANSWER} />
                <MessageRegenerateAction />
              </MessageActions>
              <ResponseFeedback />
            </div>
          }
        >
          {ANSWER}
        </ChatMessage>
      </div>
    </Example>
  )
}

function ComposerExample() {
  const [sent, setSent] = useState<string | null>(null)
  return (
    <Example
      id="example-composer"
      caption="PromptInput: a named textarea, a visible Send button and the Enter / Shift+Enter hint."
    >
      <div className="flex w-full flex-col gap-2">
        <PromptInput aria-label="Ask the support assistant" onSubmit={(text) => setSent(text)}>
          <PromptInputTextarea placeholder="Ask about tickets, customers or trends" />
          <PromptInputFooter>
            <PromptInputTools>
              <PromptInputHint />
            </PromptInputTools>
            <PromptInputSubmit />
          </PromptInputFooter>
        </PromptInput>
        <p aria-live="polite" className="text-sm text-muted-foreground empty:sr-only">
          {sent ? `Sent: “${sent}”` : ""}
        </p>
      </div>
    </Example>
  )
}

function PrefillExample() {
  const form = useForm({ defaultValues: { company: "Acme Ltd" } })
  return (
    <Example
      id="example-prefill"
      caption="AiPrefillField: the AI value is marked until someone confirms it. Edit it to see Revert."
    >
      <form.AppForm>
        <form.Form aria-label="Supplier details" className="w-full max-w-sm">
          <form.AppField
            name="company"
            children={(field) => (
              <AiPrefillField
                label="Company name"
                aiValue="Acme Ltd"
                confidence="medium"
                guidance="Read from the uploaded invoice. Check the spelling."
              >
                <field.TextField label="Company name" autoComplete="organization" />
              </AiPrefillField>
            )}
          />
        </form.Form>
      </form.AppForm>
    </Example>
  )
}

/* ------------------------------------------------------------------ */
/* Code                                                                */
/* ------------------------------------------------------------------ */

const STREAMING = `const pending = status === "submitted" || status === "streaming"

<MessageScrollerProvider autoScroll>
  <MessageScroller>
    <MessageScrollerViewport aria-label="Conversation">
      {/* role="log" is polite by default: silence it while a response streams */}
      <MessageScrollerContent aria-live={pending ? "off" : undefined}>
        {messages.map((m) => (
          <MessageScrollerItem key={m.id} messageId={m.id} scrollAnchor={m.role === "user"}>
            {/* aria-busy while pending or streaming */}
            <ChatMessage role={m.role} status={m.status} pendingLabel="Searching 3 tickets…">
              {m.text}
            </ChatMessage>
          </MessageScrollerItem>
        ))}
      </MessageScrollerContent>
    </MessageScrollerViewport>
    <MessageScrollerButton />
  </MessageScroller>
</MessageScrollerProvider>

{/* Send becomes Stop in place while pending */}
<PromptInput status={status} onSubmit={send} onStop={stop}>…</PromptInput>

{/* The only thing that speaks: "Assistant is responding", then "Response complete" */}
<ChatStatus status={announce} />`

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const PRINCIPLES = [
  {
    title: "Say it's AI, every time.",
    body: "Anything AI generated, edited or decided carries an AiLabel that names the action. Disclose no later than the first interaction.",
  },
  {
    title: "People stay in charge.",
    body: "AI output is a draft. People can edit, revert, retry, stop and turn AI off. Consequential actions need explicit approval.",
  },
  {
    title: "Show your work, in proportion.",
    body: "Offer sources, tool steps and reasons on demand. In high-stakes flows, always pair a result with why.",
  },
  {
    title: "Calibrate trust, don't inflate it.",
    body: "State limits where the output is used, describe uncertainty in words, and don't make the AI sound human.",
  },
  {
    title: "Accessible by default.",
    body: "Streaming, motion and status changes follow the checklist below. AI affordances are never colour-only or hover-only.",
  },
] as const

const CHECKLIST: ReactNode[] = [
  <>The transcript has an accessible name; the message list is <InlineCode>role="log"</InlineCode> (MessageScroller does this).</>,
  <>Tokens stream into a node that isn't live. Start and finish are each announced once by <InlineCode>ChatStatus</InlineCode>; errors that need action use <InlineCode>role="alert"</InlineCode>.</>,
  <>Every message has its speaker in text (sr-only is fine). AI messages carry <InlineCode>AiLabel</InlineCode>.</>,
  <>Send is a visible button. Enter / Shift+Enter is shown with <InlineCode>PromptInputHint</InlineCode>, and Enter is ignored during IME composition.</>,
  <>Stop is visible, focusable and named while a response is pending, and focus doesn't drop when Send and Stop swap.</>,
  <>Focus stays in the composer after sending and never moves because content arrived. A jump-to-latest control exists (<InlineCode>MessageScrollerButton</InlineCode>).</>,
  <>Shimmer and other animation respect <InlineCode>prefers-reduced-motion</InlineCode> and always have a text equivalent.</>,
  <>Confidence, tool state, upload state and verification state use text plus icon, never colour alone.</>,
  <>Explainers and citations open on click or focus (Popover), not hover only.</>,
  <>Message actions are always in the tab order; <InlineCode>reveal="hover"</InlineCode> still shows them on focus and touch. Feedback thumbs expose <InlineCode>aria-pressed</InlineCode>.</>,
  <>Approval prompts have no timeouts, and Approve and Deny are equally prominent.</>,
  <>AI prefill: the label and Revert are keyboard reachable, and Revert's name includes the field ("Revert Company name to AI suggestion").</>,
  <>Review pages flag unchecked AI answers, and Change links include the question in hidden text.</>,
]

const ANTI_PATTERNS = [
  "Gradient or sparkle as decoration, or on features that aren't AI.",
  "A generic footer disclaimer as the only disclosure.",
  "A live region on the streaming text, or aria-atomic on the transcript.",
  "Moving focus to new responses, or collapsing panels the user opened.",
  "Hover-only actions, explainers or citations.",
  "Percentages for confidence, or confidence shown by colour alone.",
  "Hiding Stop, or taking it out of the tab order.",
  "Typing dots, human names and faces, or \"I feel\" copy.",
  "Silently overwriting values the user entered with AI prefill.",
  "Running consequential agent actions without approval, or skipping approval silently.",
] as const

export function AiPage() {
  const meta = pageMeta("/guides/ai")
  useDocumentTitle("AI", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="AI"
        description="How to design AI features with Lapis: marking AI content, streaming accessibly, earning trust, handling failure and pre-filling forms. Every example on this page is built from Lapis components."
      />

      <div><ButtonLink to="/guides/generative-ui" variant="outline">Integrate Generative UI</ButtonLink></div>

      <DocSection id="principles" title="Principles">
        <ol className="flex max-w-prose list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed">
          {PRINCIPLES.map((p) => (
            <li key={p.title}>
              <strong>{p.title}</strong> {p.body}
            </li>
          ))}
        </ol>
      </DocSection>

      <DocSection
        id="marking"
        title="Marking AI"
        description="One marker, everywhere: AiLabel for identity, AiNotice for limits."
      >
        <MarkingExample />
        <BulletList>
          <li>
            Put an <InlineCode>AiLabel</InlineCode> on every AI-generated value, message, panel or
            AI-driven control, and name the action: "Summarized by AI", not just "AI". The bare "AI"
            is for tight spots such as a message header.
          </li>
          <li>
            Add an <InlineCode>explainer</InlineCode> when people need to know what data was used and
            what to check. The label becomes a button that opens a popover on click or Enter.
          </li>
          <li>
            Use <InlineCode>AiNotice</InlineCode> next to the output for a caveat specific to it
            ("Dates may be wrong; check them against the contract"). It never replaces sources or a
            way to edit.
          </li>
          <li>
            The sparkle icon and the <InlineCode>--ai</InlineCode> colour mean AI and only AI. Don't
            use them for "new", "premium" or decoration.
          </li>
        </BulletList>
        <Prose>
          <p>
            <strong>The gradient rule.</strong> The AI gradient (<InlineCode>animate-shimmer</InlineCode>,{" "}
            <InlineCode>--ai</InlineCode> into <InlineCode>--primary</InlineCode>) appears in three
            places only: the 2px pending edge of <InlineCode>AiLabel</InlineCode>, the pending edge of{" "}
            <InlineCode>ChatStatusIndicator</InlineCode>, and the start edge of an AI-filled field. It
            never fills a surface, never sits behind text and never appears without a text label next
            to it. Under reduced motion it is static.
          </p>
        </Prose>
        <AiNotice className="max-w-prose" title="Example notice" learnMoreHref="#eu-ai-act" learnMoreLabel="Transparency obligations">
          Uses your team's open tickets from the last 30 days. Check order numbers before you reply to a customer.
        </AiNotice>
      </DocSection>

      <DocSection
        id="streaming"
        title="Streaming accessibly"
        description="Streamed text changes many times a second. Screen readers must hear the start and the end, not every token."
      >
        <ConversationExample />
        <BulletList>
          <li>
            Stream into a node that isn't live. <InlineCode>ChatMessage</InlineCode> sets{" "}
            <InlineCode>aria-busy</InlineCode> while <InlineCode>pending</InlineCode> or{" "}
            <InlineCode>streaming</InlineCode>; set <InlineCode>aria-live="off"</InlineCode> on{" "}
            <InlineCode>MessageScrollerContent</InlineCode> while a response is pending.
          </li>
          <li>
            Render one <InlineCode>ChatStatus</InlineCode> per conversation. It announces "Assistant
            is responding" once and "Response complete", "Response stopped" or "Response failed" once.
          </li>
          <li>
            Show <InlineCode>ChatStatusIndicator</InlineCode> straight away, with the actual task
            ("Searching 3 tickets…"), not "Thinking…".
          </li>
          <li>
            Stop replaces Send in the same place while a response is pending, so focus stays put. It is
            always visible, named "Stop generating" and focusable (WCAG 2.2.2).
          </li>
          <li>
            Never move focus to a new response. People navigate to it after hearing "Response
            complete"; <InlineCode>MessageScrollerButton</InlineCode> scrolls back to the latest.
          </li>
        </BulletList>
        <Code code={STREAMING} language="tsx" label="Streaming without live text" />
        <Prose>
          <p>
          Model output is Markdown from an untrusted source. Pass it to <InlineCode>ChatMessage</InlineCode>'s{" "}
          <InlineCode>content</InlineCode> (or render <InlineCode>Markdown</InlineCode> yourself): raw HTML is
          skipped and only <InlineCode>http(s)</InlineCode>, <InlineCode>mailto</InlineCode> and relative URLs
          survive, so a <InlineCode>javascript:</InlineCode> link renders as text. While{" "}
          <InlineCode>status="streaming"</InlineCode>, half-written fences, bold and links render in their
          final shape instead of jumping. Never pass model text through <InlineCode>dangerouslySetInnerHTML</InlineCode>,
          and ask the model for <InlineCode>###</InlineCode> headings and descriptive link text so the page
          outline and link purpose hold up.
          </p>
        </Prose>
        <ComposerExample />
      </DocSection>

      <DocSection id="trust" title="Trust and feedback">
        <BulletList>
          <li>
            Treat output as a draft the user owns: copy, regenerate and edit sit under each answer in{" "}
            <InlineCode>MessageActions</InlineCode>. Keep the previous answer reachable after a
            regenerate.
          </li>
          <li>
            Show confidence only when it changes what people do, as a category with an action: "Low
            confidence: check this against the source document." Never "73% sure".
          </li>
          <li>
            Link claims to sources people can open with the keyboard. If the AI can't cite, say what
            it based the answer on in the explainer.
          </li>
          <li>
            <InlineCode>ResponseFeedback</InlineCode> is voluntary and out of the way: two toggles with{" "}
            <InlineCode>aria-pressed</InlineCode>, an optional reason, and a{" "}
            <InlineCode>purposeText</InlineCode> that says how the feedback is used.
          </li>
          <li>
            Ask before consequential actions (sending, paying, deleting) with equally prominent Approve
            and Deny buttons and no timeout. If you skip approval for low-risk actions, say so.
          </li>
        </BulletList>
      </DocSection>

      <DocSection
        id="errors"
        title="Errors and limits"
        description="Say what failed, why, and offer two ways forward. Never lose the user's input."
      >
        <BulletList>
          <li>
            Show a failed response as <InlineCode>ChatMessage status="error"</InlineCode> with a
            specific message and two actions, usually Try again and a manual path.
          </li>
          <li>
            Keep the draft. Return <InlineCode>false</InlineCode> from{" "}
            <InlineCode>PromptInput</InlineCode>'s <InlineCode>onSubmit</InlineCode> when a request
            couldn't be sent.
          </li>
          <li>
            At a usage limit, disable the composer and give the reason and the reset time in{" "}
            <InlineCode>disabledReason</InlineCode> ("Daily limit reached (50 of 50). It resets at
            09:00."). Show remaining quota as text.
          </li>
          <li>
            For refusals, help people rephrase or point to the manual route. Don't apologise at
            length or blame the user.
          </li>
          <li>
            Use <InlineCode>role="alert"</InlineCode> only for errors that need action now; otherwise{" "}
            <InlineCode>ChatStatus</InlineCode> reports "Response failed" politely.
          </li>
        </BulletList>
        <div>
          <ButtonLink to="/components/chat-panel?tab=examples" variant="outline">
            See the chat panel examples
          </ButtonLink>
        </div>
      </DocSection>

      <DocSection
        id="intake"
        title="Questionnaires and AI prefill"
        description="Intake flows follow GOV.UK: one thing per page, a back link, Continue, and a check-your-answers page."
      >
        <BulletList>
          <li>
            Use <InlineCode>QuestionnaireForm</InlineCode> for multi-step intake on Lapis Form. Phrase
            each step title as the question; focus moves to it on Back, Continue and Change.
          </li>
          <li>
            Branch with <InlineCode>when(values)</InlineCode>. Keep the review step: Change links carry
            the question in hidden text and empty answers read "Not provided".
          </li>
          <li>
            Autosave after each step with <InlineCode>onAutosave</InlineCode>, and resume with{" "}
            <InlineCode>defaultStep</InlineCode>. Never discard input on a validation error.
          </li>
          <li>
            Wrap AI-filled fields in <InlineCode>AiPrefillField</InlineCode>. Values stay marked
            "Suggested by AI" until someone confirms them; an edit shows "Edited by you" and a Revert
            button. Add one <InlineCode>AiNotice</InlineCode> at the top of the flow, and flag
            unchecked AI answers on the review page.
          </li>
          <li>
            Never overwrite a value the user typed with a later AI suggestion.
          </li>
        </BulletList>
        <PrefillExample />
      </DocSection>

      <DocSection id="content" title="Content and tone">
        <BulletList>
          <li>
            <strong>Name the action:</strong> "Summarized by AI", "Suggested by AI: check before
            sending".
          </li>
          <li>
            <strong>Don't anthropomorphise.</strong> No intent, feelings or social bonds. Write
            "Couldn't find a matching invoice", not "I'm so sorry, I tried really hard". Use a neutral
            avatar, never a human face.
          </li>
          <li>
            <strong>Progress copy describes the task:</strong> "Searching 3 documents…", not
            "Thinking…".
          </li>
          <li>
            <strong>Caveats are specific:</strong> "Dates may be wrong; check them against the
            contract", not "AI can make mistakes".
          </li>
          <li>
            <strong>Placeholders set scope</strong> ("Ask about tickets, customers or trends"). They
            are not labels.
          </li>
          <li>
            <strong>Feedback prompts explain the benefit:</strong> "Tell us what was wrong so we can
            improve answers like this."
          </li>
        </BulletList>
      </DocSection>

      <DocSection id="checklist" title="Accessibility checklist">
        <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-sm leading-relaxed">
          {CHECKLIST.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </DocSection>

      <DocSection id="anti-patterns" title="Anti-patterns">
        <BulletList>
          {ANTI_PATTERNS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </BulletList>
      </DocSection>

      <DocSection
        id="eu-ai-act"
        title="EU AI Act transparency"
        description="Article 50 obligations apply from 2 August 2026."
      >
        <Alert className="max-w-prose">
          <AlertTitle>Verify with legal</AlertTitle>
          <AlertDescription>
            This is a design summary, not legal advice. Confirm scope, dates and wording with your
            legal team before shipping.
          </AlertDescription>
        </Alert>
        <BulletList>
          <li>
            People must be told they are interacting with an AI system, unless it is obvious from the
            context. Put an <InlineCode>AiLabel</InlineCode> with an explainer in the chat header and
            on first use.
          </li>
          <li>
            The information must be clear and distinguishable, given no later than the first
            interaction, and meet accessibility requirements. A text label passes; a gradient or icon
            alone doesn't.
          </li>
          <li>
            Synthetic content must be marked in a machine-readable way. That marking (metadata,
            watermarking) belongs to your backend. Lapis sets{" "}
            <InlineCode>data-ai-generated</InlineCode> on AI-filled fields as a UI hook only.
          </li>
          <li>
            Deep fakes and AI-generated text published to inform the public on matters of public
            interest have their own disclosure duties.
          </li>
        </BulletList>
      </DocSection>
    </DocPage>
  )
}
