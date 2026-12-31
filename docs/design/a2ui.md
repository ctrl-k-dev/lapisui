# A2UI support in Lapis

## Decision

Build an opt-in A2UI 1.0 React adapter for agent surfaces embedded in chat or a task pane. Start with the [official protocol and schemas](https://a2ui.org/specification/v1.0/schemas/) and spike both upstream React and a native React adapter over upstream core. Prefer the upstream React integration if Lapis theming, React context, focus, SSR and bundle size meet the gates below. Use the core with native React views if the upstream custom-element wrappers fail those gates. Keep one implementation of message processing and binding semantics. [Upstream renderer SDKs](https://a2ui.org/reference/renderers/) · [React widget registration](https://a2ui.org/guides/authoring-universal-components/)

Assume the host controls the transcript, the surface slot and the agent transport. Start with inline reviews, short forms and summaries. Scope out authoring the chat shell, arbitrary pages, raw HTML, app navigation and exposing the React component registry wholesale. Make A2A transport a separate integration if a pilot needs it.

## Catalog

| Layer | Agent-facing vocabulary | Contract |
| --- | --- | --- |
| Portable composition | Surface, Column, Row, Card, List, Divider, Text | Map standard semantics to Lapis spacing, typography and frames. Surface is renderer-owned. Use List templates for repeated data in production. |
| Portable interactions | Button, TextField, CheckBox, ChoicePicker | Map to Lapis Button, Field/Input/Textarea, Checkbox and RadioGroup/Select as appropriate to the standard variants. Actions are named events with minimal typed context. |
| Lapis extension candidate | StatusBadge with a required label and a small semantic status enum | Test it in review and results flows before committing to a public schema. Keep status text visible independently of color. |
| Workflow extensions to evaluate | KeyValueList for structured reviews, then a constrained data table or change summary if pilot tasks need them | Add one only if it improves task success, visual consistency or generation cost against the composed baseline. Keep large payloads behind host-owned resources. |

The renderer should publish the canonical Basic Catalog ID only once it implements the advertised contract. A focused pilot can advertise a separate, versioned catalog until then. On the agent side, project the catalog down to the components relevant to the task even if the renderer implements more. Keep the schema and runtime validators canonical. Generate the compact model guide and component reference from that same source. A2UI 1.0 supports mixing the portable catalog with scoped application widgets using per-component catalog IDs. Modal, media, tabs and host-level AI attribution can be added independently when a real workflow needs them. [Catalog negotiation and composition](https://a2ui.org/concepts/catalogs/)

## Layout

The agent supplies semantic containers, child order and standard alignment and weight hints. The renderer translates those to flex layout and Lapis spacing, with container-width rules for narrow replies and sidebars. Use a Column for reading flow, Row for compact peer actions and metadata, Card for a coherent task and List for repetitions. Keep reading and Tab order aligned with child order. On narrow surfaces allow wrapping, shrink flexible content with a zero minimum inline size and stack groups whose controls cannot fit. Preserve scroll ownership in the host unless a bounded list explicitly requires internal scroll. Handle RTL using logical directions. Leave typography, density, gaps, breakpoint rules, colors and focus indicators to the host. Use actual headings where the protocol supplies heading semantics. Add a responsive grid only after measuring a repeated need.

## Runtime and integration

```text
Agent -> scoped catalog prompt -> generation -> schema + semantic validation
     -> host stream -> upstream processor -> surface/node subscriptions -> Lapis views
     <- host action routing <- typed event with current bound values <- user input
```

Keep independent surface lifetimes and component IDs stable across patches. Show an inert placeholder for a forward reference and report unresolved links at turn completion. Preserve focus and dirty fields through unrelated patches. Define conflict handling for remote edits to a dirty binding in the pilot. Batch updates in arrival order and subscribe to affected nodes and bindings. Cancel updates on disposal or conversation switch. Validate at both boundaries, enforce limits on bytes, depth, nodes and template expansion, and preserve the last good UI after a rejected update. Advertise only allowlisted functions with reviewed semantics. The host owns identity, authorization, confirmation, idempotency and action routing. Resolve action context at activation time and validate it again on the server. For consequential actions, bind the displayed entity and event target to the same authorized resource revision. One release record should supply both the visible build ID and the approval target. Validate binding types before enabling the action. Keep dirty inputs through unrelated patches and surface conflicts when a server edit touches a dirty field. The demo only logs events. These are live pilot gates.

The experimental host entry point and page data examples are in **Integrate the experimental profile** below. For the production adapter, add hosted transport examples, stable catalog version negotiation and official conformance checks. Index the public guide in the docs MCP before release.

## Experiments

Run the docs app with `pnpm dev` and open `/experiments/a2ui`. Choose Deployment review for a rendered fixture or Incident stream and step through three messages. Edit Summary and press Publish update to inspect the action. Paste your own message array and select Render JSON or Queue messages.

The prototype uses nine components, a single experimental catalog, flat string and boolean bindings and in-memory replay through A2UI 1.0-shaped envelopes. The incident replay splits the agent's initial document into two component batches and adds a data patch to exercise progressive rendering. It uses a local Zod validator and real Lapis controls. Transport, standard catalog negotiation, template expansion, deletion, full JSON Pointer and function RPC are deferred to the upstream SDK spike. Actions are captured locally.

Two independent Codex agents received a compact typed contract and one task each. Both outputs passed schema and graph validation on the first attempt without repairs. The deployment review produced 11 components with both actions and correct build IDs. The incident form produced 8 components with the requested binding. Replay tests verified that a changed summary appears in the action. These samples establish feasibility for two guided tasks. Catalog breadth, model differences, token cost, latency and task success under ambiguous prompts require paired trials.

Warmed Node 22.18 microbenchmark, 200 warmups and 1,000 timed iterations per size. Each document had a root Column, five Columns and synthetic Text nodes. Timings cover JSON parse, Zod validation, map construction and graph checks, excluding React, browser layout and network.

| Nodes | JSON bytes | p50 ms | p95 ms |
| --- | ---: | ---: | ---: |
| 50 | 3,828 | 0.031 | 0.037 |
| 250 | 19,658 | 0.147 | 0.179 |
| 500 | 39,656 | 0.295 | 0.354 |

Registry DNS was unavailable in the workspace, so upstream package installation and the equivalent SDK bundle/runtime measurements remain open. Use the numbers above as a replay baseline only.

## Delivery and gates

1. **Adapter spike.** Pin the upstream SDK and schema versions. Compare upstream React widget overrides with native React over upstream core. Use the same wire fixtures and measure isolated gzip size and dependencies, SSR/hydration, Lapis context and theme inheritance, focus retention and disposal. Check fixtures against official schemas. Pick the integration that passes these gates and requires the least protocol code.
2. **Pilot and documentation.** Embed in one host with read-only review and editable incident flows. Compile schema and prompt artifacts from one catalog. Document happy path, malformed output and typed action callbacks. Validate keyboard traversal, 320 px reflow, 200% zoom, RTL, dark mode, contrast, automated axe and screen-reader announcements. Avoid announcing every streaming patch.
3. **Client performance.** Measure 50-node and 250-node initial surfaces and 10 updates/sec with a focused field on Chromium and Firefox, including a throttled mobile profile. Initial targets are under 100 ms p95 from renderable local message to paint, under 4 ms p95 of main-thread processing per update batch, and no surface-attributable task over 50 ms in the test window. Measure parse, validation, React commits and layout separately. Require zero A2UI bytes in the normal Lapis entry and budget up to 40 KiB gzip incremental for the basic adapter spike. Lazy-load heavier views. Move large parsing or validation batches off-thread if the measured budget requires it, with a sliced fallback.
4. **Agent evaluation.** Run paired trials with two model tiers and three repetitions over at least 12 tasks, including a text-only control, review, form, repeated results, partial update, ambiguous request and invalid action. Compare compact contract plus examples against full schema prompting, and basic-only against basic plus semantic widgets. Keep task, model settings, permissions and fixtures fixed within each comparison. Separately score first-pass schema and graph validity, content correctness, user task completion, action argument accuracy, repair rate, input/output tokens, time to first usable surface and total time. Try one repair using path-specific errors, then return a useful text fallback. Pilot targets are at least 95% first-pass validity and 90% task completion, with zero unauthorized or incorrect side effects in the suite. Only expand the agent-facing catalog after a repeated win.
5. **Release.** Publish the opt-in adapter and versioned catalog after the pilot. Add conformance fixtures, accessibility and bundle regression gates, compatibility docs and changelog. Collect anonymized failure categories and latency distributions to guide the next additions.

### Follow-up workflow trials

Two independent Codex agents received synthetic workflow facts, the compact prototype grammar and required action names and contexts. Both returned valid first-pass messages. The rollout used 11 nodes, including a prefilled change window and a boolean notification control. Invoice exception used 13 nodes, including a multiline note, an optional PO checkbox and two distinct action contexts. The demo captures intent locally.

Prioritize Basic Catalog `DateTimeInput` for scheduling and `ChoicePicker` for structured decisions after the core shape and action path work. The rollout currently uses free text for the change window. The invoice fits the pilot, but its dot-separated details show where a semantic key-value layout could improve scanning. Keep testing that extension against ordinary composition before publishing it. [A2UI 1.0 Basic Catalog Guide](https://a2ui.org/specification/v1.0-basic-catalog-implementation-guide/)

## Chart extension

Render with Lapis LineChart and BarChart. Agents propose a query through a host tool and place the returned result on the surface.

```text
runChartQuery(expression) -> {resultId, revision, summary, effectiveScope}
MetricChart {resultId}    -> authorized snapshot -> chart, tooltip, accessible table
```

The host resolves a session-scoped dataset alias, validates the typed plan, checks authorization and executes once against a consistent data revision. Bind the resulting immutable snapshot to the authenticated session, permitted surface and expiry. Check authorization on every resolution. Give the agent a short host-generated receipt so it can judge whether the answer matches the request. The renderer reads the snapshot directly. Bind title, units, axes, tooltip, table, provenance, numeric summaries and downloads to the same result. Keep free-form agent commentary visibly separate. For an authoritative number in prose, render a host-provided summary from the same ID.

A chart stays on its revision until an explicit refresh swaps the entire binding. Cancel superseded requests and ignore late replies. Distinguish loading, empty, expired and rejected results. An authorized snapshot may stay visible during refresh with its current as-of time. Clear it if access is revoked. Transcript replay uses the prior authorized result or an unavailable state. Cache within the authorization scope and keep point arrays stable across unrelated form edits.

| Agent can request | Host derives or enforces |
| --- | --- |
| A registered metric or supported query, filters and dimensions, range, grouping and bucket | Dataset access, metric and allowed values, time zone, defaults and query budgets |
| Placement of the resulting chart | Result identity and revision, title, units, filters, effective range, missing data and truncation |
| A supported comparison or an explicit refresh | Chart family, scales, sorting, styling, accessibility and replacement rules |

Lead with registered metric recipes for common tasks. Keep the compact pipeline for supported exploration. Generate recipes, allowed values, validation and prompt instructions from one capability registry. Errors should name allowed choices and permit one repair. Ask for clarification or fall back to text when essential scope is missing. Evaluate whether agents choose the correct measure, scope and result handle independently of whether the query parses.

```text
select(checkout_reqs).filter(environment == "production").filter(date >= "2026-06-02").bucket(date, day).aggregate(p95(latency_ms))
select(invoice_exceptions).filter(currency == "USD").group(reason).aggregate(sum(mismatch_usd))
```

The spike separates **Chart query** from the A2UI editor. It runs against fixed synthetic data and issues a local surface-scoped result ID. The editor and renderer accept that handle as the chart's sole data input. Invalid queries retain the last rendered result. Unknown categorical values produce allowed choices. USD totals require an explicit USD filter, and invoice count counts exception rows. Checkout uses UTC day buckets, nearest-rank p95 over matching synthetic observations and null gaps for missing days. Plots, tooltips and the accessible table consume the same rows and metadata. Authentication, retention, revocation and stale network response handling are live pilot work.

Before a live pilot, define limits on request cost, points and cardinality, partial bucket rules, conversion semantics, minimum group size and allowed aggregation of derived measures. Never average precomputed percentiles. Exclude arbitrary functions, row literals and cross-dataset joins. Measure query execution, lazy chart chunk, first paint and unrelated field edits separately from parser throughput. Verify values and gaps in browser, at 320 px and at 200% zoom. Test stale and cross-surface IDs, late replies and dirty fields.

### Expression generation trial

Two independent Codex agents got the same three chart tasks and one deliberately unavailable task. One received the compact grammar and one an equivalent structured query shape. First-pass semantic scoring checked source, filters, partition and aggregate. The compact expressions also ran against the synthetic host data. Task 1 tested p95 rather than mean, task 2 amount rather than count, and task 3 reused the checkout source with a different aggregate. Both agents returned `null` for account signups because that dataset was absent.

| Format | Correct first pass | Unavailable task handled | Minified output bytes |
| --- | ---: | ---: | ---: |
| Compact expression | 3/3 | Yes | 374 |
| Structured JSON | 3/3 | Yes | 708 |

Minified sizes include the array, escaping and the null response. The expression output was 47% smaller in this trial. Model token counts and latency were unavailable, and one agent per format cannot establish a reliability difference. The next paired eval should include ambiguous units and dates, unavailable fields, invalid syntax, intentionally empty results and charting versus a plain-text answer. Report semantic accuracy and repair rate separately from syntax validity.

In the demo, choose **Checkout latency** or **Invoice mismatch chart**, edit **Chart query**, and press **Run query**. Both presets use the compact agent's output. The resulting A2UI message contains a chart result ID. Try a misspelled filter, a CAD selection for the USD measure or an inline data array in the chart message.

## Integrate the experimental profile

Use the flat `@ctrl-k/lapis/a2ui` entry. It is opt-in and has no chart renderer dependency. The current profile is versioned separately from the upstream Basic Catalog. It is suitable for a bounded pilot, with upstream conformance and production transport still tracked in Delivery and gates.

### Start with data the page already has

```tsx
import { useEffect, useState } from "react"
import { A2uiSurface, createA2uiSession, useA2uiSession, type A2uiAction } from "@ctrl-k/lapis/a2ui"

type TicketSurfaceProps = {
  openCount: number
  subscribe: (receive: (message: unknown) => void) => () => void
  sendAction: (action: A2uiAction) => void
  onMessageError: (error: unknown) => void
}

function TicketSurface({ openCount, subscribe, sendAction, onMessageError }: TicketSurfaceProps) {
  const [session] = useState(() => createA2uiSession())
  const surface = useA2uiSession(session)

  // subscribe receives individual JSON-decoded messages and returns cleanup.
  useEffect(() => subscribe((input) => {
    try {
      session.receive(input)
    } catch (error) {
      onMessageError(error)
    }
  }), [session, subscribe, onMessageError])

  return (
    <A2uiSurface
      surface={{ ...surface, hostData: { queueStatus: `${openCount} open tickets` } }}
      onValueChange={session.setValue}
      onAction={sendAction}
    />
  )
}
```

Decode bounded transport frames before calling `receive`. Call `session.finish()` at the end of the stream to report any missing child references. A rejected message leaves the current snapshot intact. Keep one store per active surface and key the React integration by session ID. Pages using imperative data subscriptions can publish values with `session.setHostData`. Pass `getA2uiCatalog()` to the generation layer for the component schemas and catalog ID. Tell the agent which page keys are available. For example, `Text` can address `{"@path":"/host/queueStatus"}`. These references read current page state independently of agent-editable fields. Host values can also supply action context, with authorization and current resource checks still owned by the action handler. Expose only fields that belong on the surface. Try **Page data** in the workbench to change page state without an agent message.

### Add charts when the workflow needs them

1. Advertise `getA2uiCatalog({ charts: true })` and your own source and measure capabilities. Keep the chart tool outside the surface transport.
2. In the query tool, call `parseA2uiChartQuery(expression)` from `@ctrl-k/lapis-react/lib/a2ui-query`. The parser returns a typed source, filter list, partition and aggregate, with column diagnostics for syntax errors. Authorize each AST node against your registry, then call the existing page data service using bound parameters or an allowlisted operation. Treat source aliases and field names as request data. Never interpolate them into a database statement.
3. Keep the `A2uiChartResult` in the authorized host result cache. It declares the normalized series, title, provenance, formatting, filters and range. This is also usable for page data that is already grouped or aggregated. Such apps can skip the query language and register the same result directly. Give the agent the handle and effective scope.
4. Supply the authorized `chartResults` map when initializing a surface. For streaming integrations, call `session.setChartResults(nextMap)` with newly authorized results before receiving dependent messages. Each entry maps a result ID to `{ surfaceId, result }`. A `MetricChart` component uses `@catalogId: a2uiChartCatalogId` and `resultId`. The adapter checks ownership for the surface before accepting it. Pass `renderChart={(result) => <A2uiChart result={result} />}` using `A2uiChart` from `@ctrl-k/lapis/a2ui-chart` or render the normalized result with your own view. Lazy import the renderer when charts are rare.

For a page that already fetches daily counts, the chart tool can register the rows directly:

```tsx
import { a2uiChartCatalogId, type A2uiChartResult } from "@ctrl-k/lapis/a2ui"
import { A2uiChart } from "@ctrl-k/lapis/a2ui-chart"

// Owned by the app session. resultId comes from the authenticated data service.
const result: A2uiChartResult = {
  kind: "line", title: "Tickets opened", source: "Support queue",
  categoryLabel: "Day (UTC)", unit: "tickets", filters: ["Last 7 days"],
  points: dailyCounts.map(({ day, count }) => ({ label: day, value: count })),
}
session.setChartResults(new Map(session.getSnapshot().chartResults).set(resultId, {
  surfaceId: "support", result,
}))

// Agent surface component definition.
const node = { id: "trend", component: "MetricChart", "@catalogId": a2uiChartCatalogId, resultId }

// App-owned rendering policy.
<A2uiSurface surface={surface} renderChart={(snapshot) => <A2uiChart result={snapshot} />} />
```

Keep IDs unique to the authorized snapshot. Replace handles on refresh, remove them on revocation and apply a retention limit to the host registry. The example keeps the result on the page side, so the agent only needs to know the handle.

The workbench uses those same imports with synthetic query fixtures. The fixture engine owns the small catalog and execution semantics. The shared package has no fixture datasets, backend dependencies or query executor. The application owns authorization, connection lifecycle and registry retention.

The chart-free consumer bundle measured 58.7 KiB min+gzip for the surface renderer and session. It contains no chart renderer or Recharts. This exceeds the 40 KiB pilot goal above. Compare the upstream integration and a smaller validator before setting the public release budget.
