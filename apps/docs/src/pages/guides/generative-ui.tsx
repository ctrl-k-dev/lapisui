import { useState } from "react"

import { A2uiSurface, a2uiCatalogId, createA2uiSession, useA2uiSession } from "@ctrl-k/lapis/a2ui"
import { Badge } from "@ctrl-k/lapis/badge"
import { Button } from "@ctrl-k/lapis/button"
import { ButtonLink } from "@/components/button-link"
import { CodeBlock } from "@/components/code-block"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const queueMessage = {
  version: "1.0",
  createSurface: {
    surfaceId: "support",
    catalogId: a2uiCatalogId,
    components: [
      { id: "root", component: "Card", child: "queue_status" },
      { id: "queue_status", component: "Text", text: { "@path": "/host/queueStatus" } },
    ],
  },
}

function PageDataExample() {
  const [openCount, setOpenCount] = useState(3)
  const [session] = useState(() => {
    const session = createA2uiSession()
    session.receive(queueMessage)
    session.finish()
    return session
  })
  const surface = useA2uiSession(session)

  return (
    <div className="flex flex-col items-start gap-3">
      <A2uiSurface surface={{ ...surface, hostData: { queueStatus: `${openCount} open tickets` } }} />
      <Button variant="outline" onClick={() => setOpenCount((count) => count + 1)}>
        Add a ticket
      </Button>
    </div>
  )
}

const PAGE_CODE = `import { useEffect, useState } from "react"
import {
  A2uiSurface, createA2uiSession, useA2uiSession, type A2uiAction,
} from "@ctrl-k/lapis/a2ui"

type Props = {
  openCount: number
  subscribe: (
    onMessage: (message: unknown) => void,
    onComplete: () => void,
  ) => () => void
  sendAction: (event: A2uiAction) => void
  reportError: (error: unknown) => void
}

export function SupportPanel({ openCount, subscribe, sendAction, reportError }: Props) {
  const [session] = useState(() => createA2uiSession())
  const surface = useA2uiSession(session)

  useEffect(() => subscribe(
    (message) => {
      try {
        session.receive(message)
      } catch (error) {
        reportError(error)
      }
    },
    () => {
      try {
        session.finish()
      } catch (error) {
        reportError(error)
      }
    },
  ), [session, subscribe, reportError])

  return (
    <A2uiSurface
      surface={{ ...surface, hostData: { queueStatus: \`\${openCount} open tickets\` } }}
      onValueChange={session.setValue}
      onAction={sendAction}
    />
  )
}`

const CHART_CODE = `import { A2uiSurface } from "@ctrl-k/lapis/a2ui"
import { A2uiChart } from "@ctrl-k/lapis/a2ui-chart"

// This data comes from the page’s authenticated data source.
const result = {
  kind: "line" as const,
  title: "Tickets opened",
  source: "Support queue",
  unit: "tickets",
  categoryLabel: "Day (UTC)",
  filters: ["Last 7 days"],
  points: dailyCounts.map(({ date, count }) => ({ label: date, value: count })),
}

session.setChartResults(new Map(session.getSnapshot().chartResults).set(
  resultId,
  { surfaceId: "support", result },
))

// Render the same registered snapshot when the surface references resultId.
<A2uiSurface
  surface={surface}
  renderChart={(snapshot) => <A2uiChart result={snapshot} />}
/>`

export function GenerativeUiPage() {
  const meta = pageMeta("/guides/generative-ui")
  useDocumentTitle("Generative UI", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Experimental</Badge>}
        title="Generative UI"
        description="Render an agent’s A2UI surface with Lapis components and bind it to data your application already owns."
      />
      <DocSection id="page-data" title="Start with page data">
        <Prose>
          <p>
            Use <InlineCode>@ctrl-k/lapis/a2ui</InlineCode> in an app with the Lapis stylesheet already
            installed. The same surface can show live page values, agent-written text and editable
            fields. This example uses page state for the ticket count. Add a ticket to see the value
            update without a new agent message.
          </p>
        </Prose>
        <PageDataExample />
        <CodeBlock code={JSON.stringify(queueMessage, null, 2)} lang="json" label="Agent message" />
      </DocSection>
      <DocSection id="connect" title="Connect an agent stream">
        <Prose>
          <p>
            Give the generator the schemas from <InlineCode>getA2uiCatalog()</InlineCode> and the page
            keys it can read. This is the experimental Lapis profile, with its own catalog ID. Your
            transport decodes individual JSON messages and delivers them to the session in order.
          </p>
        </Prose>
        <CodeBlock code={PAGE_CODE} label="SupportPanel.tsx" />
        <BulletList>
          <li>Use one session per active surface. Key the panel by conversation and surface ID so switching conversations resets local state.</li>
          <li>Bound transport frame sizes before decoding. A rejected message preserves the current surface. Call <InlineCode>finish()</InlineCode> when the message stream completes to catch missing references.</li>
          <li>Use <InlineCode>/host/queueStatus</InlineCode> for page-owned display data and <InlineCode>/summary</InlineCode> for an editable value in the surface’s data model. Expose only fields the agent may place on the surface.</li>
          <li>Treat callbacks as proposed actions. Authorize the resource and action in your backend, and require confirmation where the action warrants it.</li>
        </BulletList>
      </DocSection>
      <DocSection id="charts" title="Add charts when the workflow needs them">
        <Prose>
          <p>
            Enable the chart catalog with <InlineCode>getA2uiCatalog({"{"} charts: true {"}"})</InlineCode> and
            add <InlineCode>@ctrl-k/lapis/a2ui-chart</InlineCode>. Register an authorized result before
            receiving a chart that references it. Use a fresh result ID for each snapshot and associate
            it with the active surface.
          </p>
        </Prose>
        <CodeBlock code={CHART_CODE} label="Register page-owned chart data" />
        <CodeBlock
          code={JSON.stringify({
            id: "trend", component: "MetricChart", "@catalogId": "urn:lapis:a2ui:charts:1", resultId: "result_week_42",
          }, null, 2)}
          lang="json"
          label="Chart component in the agent’s message"
        />
        <Prose>
          <p>
            If the agent needs to request a grouping or aggregate, parse its expression with
            {" "}<InlineCode>parseA2uiChartQuery</InlineCode> from
            {" "}<InlineCode>@ctrl-k/lapis-react/lib/a2ui-query</InlineCode>. Validate the resulting
            syntax tree against your dataset and measure allowlist, then execute through your existing
            data service. Give the agent the result ID and effective scope. The host supplies the
            chart’s data, units and provenance directly to the renderer.
          </p>
        </Prose>
        <div><ButtonLink to="/experiments/a2ui" variant="outline">Open the A2UI workbench</ButtonLink></div>
      </DocSection>
    </DocPage>
  )
}
