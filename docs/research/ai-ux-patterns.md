# AI UX patterns for Lapis: research report

Status: research input for the AI component tier and the `/guides/ai` docs page. Researched 2026-10-13. Bracketed numbers such as [S3] point to the Sources list in section 6. Anything marked "verify" was not confirmed from a primary source.

---

## 1. Executive summary

1. **Adopt shadcn's chat primitives; don't rebuild them.** The official `@shadcn` registry now ships `message-scroller`, `message`, `bubble`, `attachment`, `marker` and `questionnaire` for `base-nova`, which is Lapis's style [S1][S2]. They cover the transcript layout, scrolling and one-question-at-a-time intake. They don't cover the parts that are specific to AI: prompt composer, streaming markdown, reasoning, tools, sources, feedback and AI labelling.
2. **Use Vercel AI Elements as a reference, not a dependency.** Its 48 components define the de facto vocabulary (PromptInput, Conversation, Message, Reasoning, Tool, Confirmation, Sources, InlineCitation, Suggestion, Task, Shimmer) [S3]. Its code uses Radix `asChild`, imports types from the `ai` package and renders markdown with `streamdown`, so it has to be ported to Base UI `render` and decoupled from the SDK before it can ship in Lapis.
3. **Mark AI at every level with one accessible system.** Carbon requires "an embedded AI label and explainability popover" on every AI component, and says not to use the AI styling as decoration [S5][S6]. Atlassian applies its AI colour to signifiers only, not whole surfaces [S12]. Lapis should do both: an `AiLabel` with a text name, a sparkle icon and a popover, plus an `--ai` token family. A gradient is never the only signal.
4. **Never put a live region on the token stream.** Stream into a node that isn't live, then announce "responding" and "response complete" once through `role="status"` [S20][S21]. shadcn's `MessageScrollerContent` renders `role="log"` with `aria-relevant="additions"` by default (checked in `@shadcn/react@0.3.1`). Its behaviour with streamed markdown, where new elements are appended mid-message, needs screen reader testing.
5. **Make Stop a first-class control.** It has to be focusable, named and keep its position while streaming. Streamed output is auto-updating content that runs alongside other content, which falls under WCAG 2.2.2 [S19][S21].
6. **Treat AI output as a draft the user owns.** HAX G9 ("Support efficient correction") and G8 ("dismissal") [S7], Apple's "refine, revert, and retry" [S15], and Carbon's revert-to-AI pattern [S5] all point to one component: an `AiPrefillField` that marks AI values, accepts edits and can revert.
7. **Show confidence as categories with an action, not percentages.** PAIR: "Numeric confidence indicators are risky," and each category should say what to do [S10]. Lapis should use text plus icon and never rely on colour alone.
8. **Match approval friction to risk for agent actions.** Shape of AI: "Match friction to risk," and "Make clear if verification is skipped" [S9]. AI Elements' `Confirmation` models the approval-requested, approval-responded and output-denied states [S3].
9. **Disclosure is a legal floor now.** EU AI Act Art. 50 applied from 2 Aug 2026. People must be told they are interacting with AI, and synthetic output must be machine-readable as such. Information has to be given "clearly and distinguishably" at first interaction and has to meet accessibility requirements [S22]. The UI half of that belongs in the design system.
10. **Intake forms: one thing per page, check answers, autosave.** GOV.UK and NN/g agree on the basics: one question per page, a back link, "Continue", a review page with Change links that carry hidden context, and save-and-resume [S16][S17][S18]. Lapis should build `Questionnaire` on shadcn's primitive, add TanStack Form bindings and a review step, and add AI prefill on top.

---

## 2. Pattern inventory

Abbreviations: **Lapis** means an existing component in `packages/react/src/components`. **shadcn** means available in the `@shadcn` registry. **New** means proposed.

### 2.1 Identity and disclosure

**AI label / badge.** This is the persistent marker that AI produced, edited or powers something, and the entry point to explanation.
- **Use** on every AI-generated value, message, panel or AI-driven control. Carbon offers a "default" variant for containers and an "inline" variant sized to the adjacent text (16/18/22 px for 12/14/16 px type) [S5].
- **Do:** name the specific action ("Summarized by AI", not just "AI"). Shape of AI: "Name the actor, every time" [S8]. Keep the label enabled even when the host control is disabled or read-only [S5].
- **Don't:** use AI colour or gradient as decoration [S6]. Don't drop the label after a human edits the content without leaving a revert path.
- **A11y:** a button with an accessible name. Carbon uses `aria-label="AI - Show information"` with `aria-expanded` and `aria-controls`. Esc closes and returns focus to the trigger [S6]. The visible text must meet 4.5:1 contrast and the icon 3:1.
- **Composes:** Lapis Button, Popover, Badge.
- **New:** `AiLabel`, `AiExplainer` (popover body with Carbon's four sections: overview, supporting details, artifacts/resources, actions [S5]).

**Generated-content marking.** A container treatment for AI regions plus a machine-readable hook.
- **Use** to set apart AI-sourced spans in mixed documents. iA Writer shows AI text in grey until a person revises it [S8].
- **A11y:** the treatment can't rely on colour alone (WCAG 1.4.1). Pair it with the label. Optionally add a visually hidden "AI-generated:" prefix at region start.
- **New:** `AiRegion` (`data-ai-generated` attribute, `--ai-border` edge, label slot). Art. 50(2) machine-readable marking (C2PA or metadata) belongs to the product backend. The DS should only expose the attribute.

**Disclosure notice / caveat.** A short limitation statement.
- **Do:** put it next to the output "at the moment of decision-making" and make it specific ("Check dates for accuracy") [S8]. Fluent requires disclaimer text on all AI responses that recommends the user verify the output [S13].
- **Don't:** rely on it. "A warning alone is insufficient" [S8].
- **Composes:** Lapis Alert or plain muted text plus AiLabel.
- **New:** `AiNotice`.

### 2.2 Prompting

**Prompt input (composer).** A textarea with send/stop, attachments, tools and an optional model select. AI Elements: `PromptInput` with Header, Body, Footer, Tools, Textarea, Submit (`status`), Select, ActionMenu, `maxFiles`, `maxFileSize` and `onError` codes [S3].
- **Keyboard:** Enter sends and Shift+Enter adds a newline, but a visible Send button is mandatory: "Do not make a hidden Enter handler the only way to send" [S21]. Ignore Enter while `event.isComposing` is true (CJK IME). AI Elements checks `isComposing` (verified in registry source).
- **Do:** keep focus in the composer after sending [S21]. Keep the draft when a request fails. Use placeholder copy that sets scope (Fluent: set expectations in "prompt bar placeholder text" [S13]). Placeholder is not a label.
- **A11y:** a visible or `sr-only` label. Submit's accessible name changes with state ("Send message", then "Stop generating"). Announce attachment errors via status. Show a character limit as text.
- **Composes:** Lapis InputGroup, Textarea, Button, DropdownMenu, Select, Tooltip, Kbd; shadcn Attachment.
- **New:** `PromptInput` family.

**Suggestions / starters.** Clickable prompt pills or cards.
- **Do:** place them near the input, insert with one click, and curate them by hand. Consider randomising order because position biases clicks [S11]. Make them context-aware after sign-in [S11]. Hybrid GUI and text input reduces the "articulation barrier" [S24].
- **Don't:** use them as the only way to learn capability. Don't make them intrusive.
- **A11y:** real buttons in a labelled group. A horizontal scroll row needs keyboard access and no hidden overflow without an affordance.
- **Composes:** Lapis Button, ToggleGroup, ScrollArea.
- **New:** `PromptSuggestions` / `PromptSuggestion`.

**Slash commands / mentions.** Inline command palette in the composer.
- **A11y:** combobox pattern (`aria-activedescendant`). Escape closes without clearing text.
- **Composes:** Lapis Command, Popover. **New:** `PromptCommandMenu` (P2).

**Attachments.** shadcn `Attachment` has `state` (`idle`, `uploading`, `processing`, `error`, `done`). Shimmer during upload and processing is built in [S2].
- **A11y:** the state must also appear as text (`AttachmentDescription`), since the shimmer is visual only. The remove action needs a name that includes the file name. Drag-and-drop needs a button equivalent.
- **Adopt** shadcn as-is.

**Voice.** Mic input with transcription (AI Elements: SpeechInput, Transcription [S3]). P2. Requires a visible recording state, text plus icon, and an editable transcript before sending.

### 2.3 Conversation

**Message list.** shadcn `MessageScroller` handles follow-the-live-edge, anchoring, jump-to-latest and restoring saved transcripts [S1]. In `@shadcn/react@0.3.1` the viewport renders `role="region"`, `aria-label="Messages"` and `tabIndex=0`, and the content renders `role="log"` with `aria-relevant="additions"`.
- **Do:** auto-scroll only when the user is already at the bottom [S21] (built in). Provide an empty state. AI Elements has `ConversationEmptyState` [S3]. Lapis Empty already covers it.
- **Risk to test:** `role="log"` is implicitly `aria-live="polite"` [S20]. When streamed markdown appends paragraphs, each one may be announced mid-stream. Options are `aria-busy="true"` on the streaming item or turning the log's live behaviour off during a stream, plus a separate completion status.
- **Adopt:** shadcn `message-scroller`, `marker`.

**Message and roles.** shadcn `Message` (`align`), `MessageAvatar`, `MessageHeader`, `MessageFooter`, `Bubble` (7 variants) [S2]. AI Elements uses `from: "user" | "assistant" | "system"` [S3].
- **A11y:** "the sender has to be in the markup" through a visually hidden "You said" or "Assistant said" [S21]. Avoid a heading per message. Primer: "Make it clear who is speaking and when content is generated by Copilot" [S14].
- **New:** a thin `ChatMessage` wrapper that maps `role` to align, bubble variant, sr-only speaker label and AiLabel.

**Streaming and "thinking".** A shimmer or typing indicator before the first token, then text streaming in.
- **Do:** show an indicator at once and describe the actual task rather than filler [S13][S15]. Fluent avoids human typing dots for AI so as not to anthropomorphise [S25].
- **A11y:** announce "Assistant is responding" once (polite) and "Response complete" once [S20][S21]. Under `prefers-reduced-motion`, swap the shimmer and cursor for static text. shadcn uses a `shimmer` utility, which Lapis would need to add with a reduced-motion override.
- **New:** `StreamingIndicator`, `useChatAnnouncer` / `ChatStatus` (sr-only `role="status"`).

**Markdown / code rendering.** AI Elements `MessageResponse` uses streamdown with GFM, KaTeX and repair of incomplete markdown during streaming. Its URL allow-lists default to `["*"]` [S3]. Lapis should default to a restricted list.
- **Composes:** Lapis CodeBlock (docs), Table.
- **New:** `MessageResponse` (markdown renderer with Lapis typography; link and image allow-lists required).

**Tool calls / tasks.** A collapsible record of what the agent did, with states. AI Elements `Tool` states: input-streaming (Pending), input-available (Running), output-available, output-error, approval-requested, approval-responded, output-denied [S3]. Shape of AI: treat each step as a state (queued, running, awaiting approval, error, completed) and keep proposed, completed and evidence views distinct [S26].
- **A11y:** state as text in the trigger name ("Search web, completed"), not just a coloured badge. Expanded by default on error.
- **Composes:** Lapis Collapsible, Badge, Spinner. **New:** `ToolCall`, `TaskList`.

**Reasoning disclosure.** Model "thinking" collapsed behind a trigger. AI Elements `Reasoning` auto-opens while streaming and closes when done, with `duration` [S3].
- **Don't** auto-collapse content the user opened. Auto-open-then-close moves content under a screen reader user. Default to closed with "Thought for 8 seconds" when reduced motion is set or the user is on AT.
- **Composes:** Collapsible. **New:** `Reasoning`.

**Citations / sources.** A sources list (count trigger, collapsible) and inline citation pills with hover cards [S3].
- **Do:** link claims to evidence. Fluent: "Make verification easy by showing sources" [S13].
- **A11y:** inline citations must be buttons or links with names ("Source 2: Bank of England, 2025"). Hover-only cards fail, so use Popover (click/focus) rather than a hover card.
- **New:** `Sources`, `Citation`.

**Message actions.** Copy, regenerate, edit, feedback and branch navigation (AI Elements `MessageActions`, `MessageBranch*` [S3]).
- **A11y:** icon buttons need names. Don't reveal them only on hover. Announce "Copied" via status. Branch control: "Response 2 of 3".
- **Composes:** Lapis ButtonGroup, Button, Tooltip. **New:** `MessageActions`, `MessageBranch` (P2).

### 2.4 Control

| Pattern | Guidance | A11y | Build |
|---|---|---|---|
| Stop | Always visible while streaming. It replaces Send in place | Focusable, named, focus kept on swap; supports 2.2.2 [S19][S21] | `PromptInputSubmit status` |
| Regenerate / retry | Offer "refine, revert, and retry" [S15]. Keep the previous answer reachable (branches) | Announce the new response | `MessageActions` |
| Edit prompt | Edit a sent user message and resend from there | Focus moves into the editor, Esc cancels | `ChatMessage` edit slot |
| Tuners / model select | Modes, parameters, model (Shape of AI "Tuners" [S8]) | Native select semantics | Lapis Select, Slider |
| Approvals | Require for consequential actions, skip for low-risk ones; show when skipped [S9]. Confirm "before significant or irreversible actions" [S15] | `role="group"` with a heading, explicit Approve/Deny buttons, no timeouts | **New** `ActionApproval` |
| Global controls | Turn AI off, clear memory (HAX G17 [S7]; PAIR: "allow users to test it out or turn it off" [S27]) | Standard Switch | Lapis Switch |

### 2.5 Trust and feedback

**Confidence / uncertainty.** Use categorical levels with an implied action, or n-best alternatives. Avoid raw percentages [S10]. Skip the display if it doesn't change decisions [S10].
- **A11y:** label text plus icon shape. Colour is supplementary (1.4.1).
- **New:** `ConfidenceIndicator` (`level: "high" | "medium" | "low"`, required `guidance` text).

**Feedback (thumbs and report).** Feedback must be voluntary and out of the way. Provide simple positive and negative controls plus a detailed report [S15]. PAIR: "reveal how feedback will benefit them" [S27]. Fluent: categories for specific problems and neutral tooltip labels [S13]. HAX G15 "Encourage granular feedback" [S7].
- **A11y:** a toggle pair with `aria-pressed`. The follow-up form opens in a Popover or Dialog with focus management. Confirm via status.
- **New:** `ResponseFeedback`.

**Explainability.** "The best explanation is likely a partial one." In high-stakes cases, "Don't say 'what' without saying 'why'" [S10]. HAX G11 "Make clear why the system did what it did" [S7]. This is delivered through `AiExplainer`.

### 2.6 Errors and limits

- **Rate limits, quota, refusals, model errors, offline.** Fluent: "Name what failed, explain why, and offer two paths forward" [S13]. Apple: when blocked, "Help people improve requests" [S15]. PAIR: "be human, not machine" and give "alternative paths forward" [S28]. Keep the user's prompt. Offer retry and an alternative (edit the prompt, use the manual flow).
- **A11y:** in-thread errors use `role="alert"` only when time-sensitive; otherwise use status [S19]. Show remaining quota as text.
- **Composes:** shadcn Bubble `variant="destructive"`, Marker, Lapis Alert. **New:** `ChatError` (preset variants: `rate-limit`, `refusal`, `network`, `context-limit`).

### 2.7 Questionnaire and intake

**Wizard vs one-at-a-time.** GOV.UK starts from "one thing per page." It requires a Back link, heading and "Continue" button, says not to break browser back, and treats a progress indicator as optional ("test without one first") [S16]. NN/g: use wizards for novices and infrequent tasks, enforce order, label buttons with the next action, and allow saving state and resuming later [S18].
- **shadcn `questionnaire`** provides Root (controlled `item`, `items`, `shortcuts: "letters" | "numbers"`), Progress (`role="progressbar"`, `aria-live="polite"`, label "Questionnaire progress"), Item (fieldset with `status`), Title (legend), Choices, Choice, Input, Error, and Previous, Skip, Next, Submit with `aria-keyshortcuts` (verified in `@shadcn/react@0.3.1`). Branching works through controlled `item` and `onItemChange`. There is no review step and no TanStack integration.
- **Review/edit.** GOV.UK Check answers: Change links with hidden text ("Change *date of birth*"), return to review after an edit, show "Not provided" for skipped questions, and a specific submit label [S17].
- **Autosave / recovery.** Persist per step, restore on return, and never discard input on error. Lapis `Form` already focuses the first invalid field (`focusOnInvalid`) and has `FormErrors`.
- **AI prefill.** The Carbon model: AI-supplied values carry the AI label. When the user overrides a value, the label becomes a revert button. "Users can manually override AI-suggested content, but they should always be able to programmatically switch back" [S5][S6]. Add categorical confidence and a "Verify" affordance for low-confidence values. On the review page, flag still-unverified AI values.
- **New:** `Questionnaire` (Lapis-styled shadcn plus TanStack adapter), `QuestionnaireReview`, `AiPrefillField`.

---

## 3. Proposed Lapis AI component tier

Suggested package path: `packages/react/src/components/ai/*`, exported as `@ctrl-k/lapis-react/components/ai`. Keep it SDK-agnostic: plain props, plus optional adapters for the AI SDK `UIMessage` in a separate entry.

| # | Component | Props sketch | Composition | Source | Pri |
|---|---|---|---|---|---|
| 1 | `AiLabel` + `AiExplainer` | `variant: "default" \| "inline"`, `size`, `children` (label text, default "AI"), `explainer?: ReactNode`, `reverted?: boolean`, `onRevert?` | Button, Popover, sparkle icon, `--ai` tokens | Build (Carbon model) | P0 |
| 2 | AI tokens + `shimmer` utility | `--ai`, `--ai-foreground`, `--ai-subtle`, `--ai-border`, `--ai-gradient`; `.shimmer` with reduced-motion fallback | globals.css, tokens contrast tests | Build | P0 |
| 3 | Conversation primitives | as shipped | MessageScroller, Message, Bubble, Marker, Attachment | **Adopt shadcn** (`base-nova`) | P0 |
| 4 | `ChatMessage` | `role: "user" \| "assistant" \| "system" \| "tool"`, `status: "pending" \| "streaming" \| "done" \| "error"`, `speakerLabel?`, `aiLabel?`, `actions?` | Message, Bubble, AiLabel, sr-only label, `aria-busy` while streaming | Build | P0 |
| 5 | `MessageResponse` | `children: string`, `streaming?`, `allowedLinkPrefixes`, `allowedImagePrefixes`, `components?` | streamdown or react-markdown, Lapis typography, CodeBlock | Port idea from AI Elements | P0 |
| 6 | `PromptInput` | `value/onValueChange`, `onSubmit({text, files})`, `status: "ready" \| "submitted" \| "streaming" \| "error"`, `onStop`, `accept`, `maxFiles`, `maxFileSize`, `onError`, `submitOnEnter=true`; parts Textarea, Tools, Submit, AttachmentsArea | InputGroup, Textarea, Button, Attachment, DropdownMenu, Kbd | Port AI Elements API to Base UI `render` | P0 |
| 7 | `ChatStatus` / `useChatAnnouncer` | `announce(msg)`; auto messages for start, complete, stopped, error | sr-only `role="status"` | Build | P0 |
| 8 | `MessageActions` | `onCopy`, `onRegenerate`, `onEdit`; items with required `label` | ButtonGroup, Button, Tooltip | Port | P0 |
| 9 | `ResponseFeedback` | `value: "up" \| "down" \| null`, `onValueChange`, `categories?`, `onSubmitDetail?`, `purposeText` | Toggle, Popover, RadioGroup, Textarea | Build | P0 |
| 10 | `AiNotice` | `children` (specific caveat), `learnMoreHref?` | text + AiLabel | Build | P0 |
| 11 | `ChatError` | `kind`, `onRetry`, `secondaryAction` | Bubble destructive / Alert | Build | P1 |
| 12 | `PromptSuggestions` | `items: {label, prompt}[]`, `onSelect`, `layout: "pills" \| "cards"` | Button, ScrollArea | Port | P1 |
| 13 | `Reasoning` | `streaming`, `duration`, `open/onOpenChange`, `defaultOpen=false` | Collapsible, shimmer | Port (default closed) | P1 |
| 14 | `ToolCall` / `TaskList` | `name`, `state` (AI Elements' 7 states), `input`, `output`, `errorText` | Collapsible, Badge, Spinner, CodeBlock | Port | P1 |
| 15 | `ActionApproval` | `title`, `summary`, `risk: "low" \| "high"`, `onApprove`, `onDeny`, `state` | Card/Alert, Button | Port AI Elements Confirmation | P1 |
| 16 | `Sources` / `Citation` | `sources: {id,title,url,snippet?}[]`; `Citation index sourceId` | Collapsible, Popover (not hover card) | Port | P1 |
| 17 | `AiPrefillField` | wraps any TanStack field: `aiValue`, `confidence?`, `verified`, `onVerify`, `onRevert` | Field, AiLabel, ConfidenceIndicator | Build | P1 |
| 18 | `ConfidenceIndicator` | `level`, `guidance` | Badge, icon | Build | P1 |
| 19 | `Questionnaire` + `QuestionnaireReview` | shadcn API plus `form` (TanStack) binding, `persistKey`, `onBranch(item, values) => next` | shadcn questionnaire, Lapis Form | **Adopt shadcn**, add adapter | P1 |
| 20 | `ModelSelector`, `PromptCommandMenu`, `MessageBranch`, `SpeechInput`, `ContextMeter`, `ActionPlan` | — | Select, Command, ButtonGroup | Port when needed | P2 |

**Adopt vs build.** Adopt shadcn `message-scroller`, `message`, `bubble`, `attachment`, `marker` and `questionnaire` verbatim (they target Base UI). For AI Elements items, port the API names and state models, rewrite `asChild` as `render`, drop the `ai` type imports, and harden the a11y defaults (Popover over HoverCard, closed Reasoning, restricted URL allow-lists). Build the identity layer (AiLabel, tokens, AiNotice, AiPrefillField, ConfidenceIndicator, ResponseFeedback, ChatStatus) because neither registry has it.

---

## 4. Draft guidance: `/guides/ai`

### Principles

1. **Say it's AI, every time.** Anything AI generated, edited or decided carries an `AiLabel` that names the action. Disclosure comes no later than the first interaction (EU AI Act Art. 50(5) [S22]).
2. **People stay in charge.** AI output is a draft. Users can edit, revert, retry, stop and turn AI off. Consequential actions need explicit approval.
3. **Show your work, in proportion.** Offer sources, tool steps and reasoning on demand. In high-stakes flows, always pair a result with its reason [S10].
4. **Calibrate trust, don't inflate it.** State limits at the point of use. Show uncertainty in words. Don't anthropomorphise.
5. **Accessible by default.** Streaming, motion and status changes follow the checklist below. AI-specific affordances are never colour-only or hover-only.

### Visual language

- **Token.** `--ai` is one hue, distinct from `--primary` and `--destructive`. `--ai-subtle` is a tint for backgrounds, and `--ai-border` is an edge for AI regions. All pass the existing tint-contrast tests: text 4.5:1, non-text 3:1 against the surfaces they sit on, in light and dark.
- **Gradient rule.** `--ai-gradient` may appear only on the AiLabel mark, a 2 px region edge, and the streaming shimmer. It never fills large surfaces, never sits behind body text and never stands alone. Every gradient use has an adjacent text label. With `prefers-reduced-motion` the shimmer is static and with `forced-colors` the edge falls back to `CanvasText`.
- **Iconography.** One sparkle glyph (Lucide `Sparkles`) means AI, and only AI. Don't reuse it for "new", "premium" or "magic". Atlassian uses the same sparkle-on-object convention [S12].
- **Assistant identity.** Use a neutral avatar or mark, not a human face. The name is optional and fixed per product.

### Content guidelines

- **Name the action:** "Summarized by AI", "Suggested by AI: check before sending".
- **Don't anthropomorphise.** Fluent: "Avoid language that suggests the AI has intent, emotions, consciousness, or social bonds", and use the first person only when it's functional [S13]. Write "Couldn't find a matching invoice", not "I'm so sorry, I tried really hard".
- **Uncertainty wording:** use categories with actions. "Low confidence: check this against the source document." Not "73% sure."
- **Caveats must be specific to the content** ("Dates may be wrong; check them against the contract"). Avoid generic boilerplate, and never let a caveat stand in for sources [S8].
- **Progress copy** describes the task: "Searching 3 documents…", not "Thinking…" [S13][S15].
- **Errors:** what failed, why, and two ways forward [S13]. Keep the user's input.
- **Feedback prompts** explain the benefit: "Tell us what was wrong so we can improve answers like this" [S27].

### Accessibility checklist for AI features

- [ ] The transcript has an accessible name. The message list is `role="log"` or an equivalent tested pattern.
- [ ] Tokens stream into a node that isn't live. Start and finish are each announced once via `role="status"`. Errors that need action use `role="alert"`.
- [ ] Every message exposes its speaker in text (sr-only is fine). AI messages carry `AiLabel`.
- [ ] Send is a visible button. Enter/Shift+Enter is documented with `Kbd`. Enter is ignored during IME composition.
- [ ] Stop is visible, focusable and named while streaming, and focus doesn't drop when Send and Stop swap.
- [ ] Focus stays in the composer after sending. Focus never moves because content arrived. A "Jump to latest" control exists (`MessageScrollerButton`).
- [ ] Shimmer, cursor and typing animations respect `prefers-reduced-motion` and have a text equivalent.
- [ ] Confidence, tool state, upload state and verification state use text plus icon, never colour alone.
- [ ] Citations and the AI explainer open on click or focus (Popover), not hover only.
- [ ] Message actions are always in the tab order, not revealed on hover only.
- [ ] Approval prompts have no timeouts. Approve and Deny are equally prominent buttons.
- [ ] AI prefill: the label and revert are each keyboard reachable, and the revert button's name includes the field ("Revert date of birth to AI suggestion").
- [ ] Review page Change links include hidden field names [S17].
- [ ] Rendered markdown keeps semantic headings, lists and tables. Code blocks are scrollable regions with names.

### Data and privacy affordances

- Say what data the AI uses, whether it is used for training, and how to delete it (PAIR scope, reach and removal [S10]; Apple: ask permission, "use the minimum data you need and always offer a clear way to opt out" [S15]).
- Show attachment scope before sending ("This file will be sent to the model").
- Offer incognito or no-memory modes and memory controls where memory exists (Shape of AI "Incognito Mode", "Memory" [S8]).
- Provide an "AI off" control for any AI feature that isn't the product's core (HAX G17 [S7]).

### Anti-patterns

- Gradient or sparkle as decoration, or on non-AI features.
- A generic footer disclaimer as the only disclosure.
- A live region on the streaming text, or `aria-atomic="true"` on the transcript.
- Auto-moving focus to new responses. Auto-collapsing panels the user opened.
- Hover-only actions or citations.
- Numeric confidence without context. Confidence shown by colour alone.
- Hiding Stop, or removing it from the tab order.
- Human typing dots, fake human names, or "I feel" copy.
- Silently overwriting user-entered values with AI prefill.
- Running consequential agent actions without approval, or skipping approval silently [S9].

---

## 5. Open questions for the product owner

1. **AI hue.** Should `--ai` be a new hue or a variant of `--primary`? A new hue gives clearer identity but adds palette and contrast-test load.
2. **SDK coupling.** Should the tier ship adapters for the Vercel AI SDK `UIMessage` (faster adoption) or stay strictly SDK-agnostic?
3. **Markdown engine.** streamdown (AI Elements' choice, handles incomplete markdown) or react-markdown with a repair step? Does it affect bundle-size budgets?
4. **Reasoning display.** Should Lapis show model reasoning at all by default, or only tool and step summaries?
5. **Questionnaire ownership.** Wrap shadcn's `questionnaire` with a TanStack adapter, or build one-at-a-time mode on Lapis `Form`? This decides whether there is one forms story or two.
6. **Compliance scope.** Should the DS ship a `data-ai-generated` convention and docs for Art. 50 marking, or leave all compliance to products? (The Omnibus transitional date of 2 Dec 2026 for legacy systems needs legal confirmation [S23].)
7. **Feedback taxonomy.** Is there a shared category list (inaccurate, harmful, off-topic, other) across products?
8. **AT test matrix.** Which screen readers and browsers are required to sign off on streaming behaviour (minimum NVDA + Firefox, VoiceOver + Safari)?

---

## 6. Sources

- **[S1]** shadcn chat rules (vendored): `.agents/skills/shadcn/rules/chat.md`. Covers MessageScroller, Message, Bubble, Attachment, Marker; autoScroll, scrollAnchor, MessageScrollerButton; `shimmer` for thinking.
- **[S2]** `pnpm dlx shadcn@latest search @shadcn -q message|chat|prompt|ai|questionnaire` and `view @shadcn/{message,message-scroller,bubble,attachment,marker,questionnaire}`, run 2026-10-13 from `packages/react`. "prompt" returned nothing. "chat" returned only Chart and dashboard. Primitives come from `@shadcn/react@0.3.1` (npm), which was inspected for roles: `role="log"`, `aria-relevant="additions"`, `role="progressbar"` with `aria-live="polite"`, and `aria-keyshortcuts`.
- **[S3]** Vercel AI Elements: https://elements.ai-sdk.dev/ (48 components in Chatbot, Code, Voice, Workflow and Utilities groups); component pages /components/prompt-input, /message, /conversation, /reasoning, /tool, /confirmation, /sources, /suggestion, /task, /inline-citation; setup at /docs/setup (`npx ai-elements@latest add …` or `npx shadcn@latest add @ai-elements/…`). The registry source was inspected via the shadcn CLI: it uses `asChild`, `role="log"`, `isComposing`, `use-stick-to-bottom` and `streamdown`.
- **[S5]** Carbon AI label usage: https://carbondesignsystem.com/components/ai-label/usage/. Covers variants and sizes, the explainability popover template, revert-to-AI, and "never disabled".
- **[S6]** Carbon for AI: https://carbondesignsystem.com/guidelines/carbon-for-ai/ ("Each AI component is required to have an embedded AI label and explainability popover"; "Don't use the Carbon for AI styling as decoration"). AI label accessibility: https://carbondesignsystem.com/components/ai-label/accessibility/ (`aria-label="AI - Show information"`, toggletip keyboard, revert button).
- **[S7]** Microsoft HAX Toolkit Design Library, 18 guidelines: https://www.microsoft.com/en-us/haxtoolkit/library/. Phases ("initial interaction, during interaction, when wrong, over time"): https://www.microsoft.com/en-us/haxtoolkit/ai-guidelines/. Paper: https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/
- **[S8]** Shape of AI: https://www.shapeof.ai/ (pattern taxonomy); /patterns/caveat; /patterns/disclosure ("Name the actor, every time"; "Don't fake human interaction").
- **[S9]** Shape of AI, Verification: https://www.shapeof.ai/patterns/verification ("Match friction to risk"; "Make clear if verification is skipped").
- **[S10]** Google PAIR, Explainability + Trust: https://pair.withgoogle.com/chapter/explainability-trust/ ("The best explanation is likely a partial one"; "Numeric confidence indicators are risky").
- **[S11]** NN/g, Designing Use-Case Prompt Suggestions: https://www.nngroup.com/articles/designing-use-case-prompt-suggestions/
- **[S12]** Atlassian Design, AI and Rovo pattern: https://atlassian.design/patterns/ai-rovo (sparkle on common icons; Rovo colour on signifiers). Summarised from a search snippet because the page body didn't render. Verify.
- **[S13]** Fluent 2, Responsible AI: https://fluent2.microsoft.design/responsible-AI (disclaimer on all AI responses; no anthropomorphism; "Name what failed, explain why, and offer two paths forward").
- **[S14]** GitHub Primer, Copilot accessibility principles: https://primer.style/accessibility/foundations/copilot-principles
- **[S15]** Apple HIG, Generative AI: https://developer.apple.com/design/human-interface-guidelines/generative-ai (read via the unofficial mirror https://sosumi.ai/design/human-interface-guidelines/generative-ai): "Clearly identify when and where you use AI"; "refine, revert, and retry"; voluntary feedback.
- **[S16]** GOV.UK Design System, Question pages: https://design-system.service.gov.uk/patterns/question-pages/
- **[S17]** GOV.UK Design System, Check answers: https://design-system.service.gov.uk/patterns/check-answers/
- **[S18]** NN/g, Wizards: https://www.nngroup.com/articles/wizards/
- **[S19]** W3C, Understanding SC 4.1.3 Status Messages: https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html. Understanding SC 2.2.2 Pause, Stop, Hide: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html (auto-updating content presented alongside other content must be pausable or stoppable).
- **[S20]** MDN, ARIA log role: https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/log_role (implicit `aria-live="polite"`, `aria-atomic="false"`, accessible name required).
- **[S21]** accessibility.build, Accessible AI chat interfaces: https://accessibility.build/guides/accessible-ai-chat (non-live streaming node with a one-time status; visible Send; Stop "present, focusable, and named"; sr-only speaker labels). This is a secondary source; corroborated by https://tianpan.co/blog/2026/04/17/ai-accessibility-streaming-screen-readers
- **[S22]** EU AI Act Article 50: https://artificialintelligenceact.eu/article/50/ (applies 2 Aug 2026; para 1 interaction disclosure, para 2 machine-readable marking, para 5 "clearly and distinguishably… at the latest at the time of the first interaction", accessibility).
- **[S23]** Digital Omnibus on AI, Art. 50(2) transitional period to 2 Dec 2026 for systems already on the market: https://www.twobirds.com/en/insights/2026/digital-omnibus-on-ai-provisional-agreement-reached-at-the-may-trilogue and https://labs.cloudsecurityalliance.org/research/csa-research-note-eu-ai-act-article50-watermarking-deadline/. Sources differ on whether it has been formally adopted. Verify on EUR-Lex.
- **[S24]** NN/g, Overcoming the Articulation Barrier with Hybrid Interfaces: https://www.nngroup.com/articles/ai-articulation-barrier/
- **[S25]** Fluent 2, Wait UX: https://fluent2.microsoft.design/wait-ux (indicators appear immediately; Copilot gradient shimmer; morse-code typing animation to avoid implying a human).
- **[S26]** Shape of AI, Stream of Thought: https://www.shapeof.ai/patterns/stream-of-thought; Action plan: https://www.shapeof.ai/patterns/action-plan ("Silent deviation quickly erodes trust").
- **[S27]** Google PAIR, Feedback + Control: https://pair.withgoogle.com/chapter/feedback-controls/
- **[S28]** Google PAIR, Errors + Graceful Failure: https://pair.withgoogle.com/chapter/errors-failing/

Not reached: Salesforce SLDS Einstein guidance (no primary page found) and the full UK AI Playbook text. The GOV.UK Algorithmic Transparency Recording Standard covers publishing records about tools, not UI disclosure: https://www.gov.uk/government/publications/guidance-for-organisations-using-the-algorithmic-transparency-recording-standard/algorithmic-transparency-recording-standard-guidance-for-public-sector-bodies
