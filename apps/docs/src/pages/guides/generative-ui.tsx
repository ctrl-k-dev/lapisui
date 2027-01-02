import { useState } from "react"

import { Code } from "@ctrl-k/lapis-react/components/code"
import { A2uiSurface, type A2uiNode } from "@ctrl-k/lapis/a2ui"
import { Badge } from "@ctrl-k/lapis/badge"
import { Button } from "@ctrl-k/lapis/button"
import { ButtonLink } from "@/components/button-link"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

function PageDataExample() {
  const [openCount, setOpenCount] = useState(3)
  const root: A2uiNode = {
    id: "root", component: "Card",
    child: { id: "queue_status", component: "Text", text: `${openCount} open tickets` },
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <A2uiSurface root={root} />
      <Button variant="outline" onClick={() => setOpenCount((count) => count + 1)}>
        Add a ticket
      </Button>
    </div>
  )
}

const PAGE_CODE = `import { A2uiSurface, type A2uiNode } from "@ctrl-k/lapis/a2ui"

type SupportPanelProps = {
  surfaceId: string
  openCount: number
  note: string
  updateNote: (value: string) => void
  requestReview: () => void
}

export function SupportPanel(props: SupportPanelProps) {
  // An app adapter normally builds this tree from its runtime’s resolved state.
  const root: A2uiNode = {
    id: "support",
    component: "Column",
    children: [
      { id: "count", component: "Text", text: \`\${props.openCount} open tickets\` },
      {
        id: "note", component: "TextField", label: "Reviewer note",
        value: props.note, multiline: true, onChange: props.updateNote,
      },
      {
        id: "review", component: "Button", label: "Request review",
        onPress: props.requestReview,
      },
    ],
  }
  return <A2uiSurface key={props.surfaceId} root={root} />
}`

const CHART_CODE = `import { A2uiSurface, type A2uiNode } from "@ctrl-k/lapis/a2ui"
import { A2uiChart, type A2uiChartResult } from "@ctrl-k/lapis/a2ui-chart"

export function makeChartNode(id: string, result: A2uiChartResult | undefined): A2uiNode {
  return {
    id, component: "Custom",
    content: result ? <A2uiChart result={result} /> : <p>Chart result unavailable.</p>,
  }
}

// Resolve the agent’s result ID using the host’s authorized result store.
const root = makeChartNode("trend", resolveAuthorizedSnapshot(resultId, surfaceId))
<A2uiSurface root={root} />`

export function GenerativeUiPage() {
  const meta = pageMeta("/guides/generative-ui")
  useDocumentTitle("Generative UI", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Experimental</Badge>}
        title="Generative UI"
        description="Render resolved agent surfaces with Lapis components using the A2UI runtime your application already uses."
      />
      <DocSection id="page-data" title="Start with page data">
        <Prose>
          <p>
            Import <InlineCode>@ctrl-k/lapis/a2ui</InlineCode> in an app with the Lapis stylesheet.
            Give the renderer a view tree with resolved text and values from your page or runtime.
            Add a ticket to see the same view update with local page state.
          </p>
        </Prose>
        <PageDataExample />
      </DocSection>
      <DocSection id="connect" title="Connect your A2UI runtime">
        <Prose>
          <p>
            Your runtime receives A2UI messages, validates its catalog, resolves child references
            and data bindings, and tracks the surface. In your app adapter, map its resolved tree to
            <InlineCode>A2uiNode</InlineCode> or use the Lapis controls directly in the runtime’s
            component registry. Use your runtime’s subscription mechanism to render the latest tree.
          </p>
        </Prose>
        <Code code={PAGE_CODE} language="tsx" label="SupportPanel.tsx" />
        <BulletList>
          <li>Keep node IDs stable across updates. Key the renderer by the active surface ID to reset view identity when switching surfaces.</li>
          <li>Give the renderer resolved strings, booleans, and callbacks. Keep transport, protocol messages, and binding evaluation in the runtime.</li>
          <li>Wire field changes to the runtime’s input bindings and button presses to your action dispatcher. Authorize actions against the current resource in your backend.</li>
          <li>Map only the components your app advertises. Handle pending references and unsupported components in the adapter.</li>
        </BulletList>
      </DocSection>
      <DocSection id="charts" title="Add charts when the workflow needs them">
        <Prose>
          <p>
            Import <InlineCode>@ctrl-k/lapis/a2ui-chart</InlineCode> separately and render a
            host-owned result in a <InlineCode>Custom</InlineCode> node. Construct that node in app
            code after checking the result handle against the active surface. The same snapshot
            supplies the chart, tooltip, and accessible table. Set <InlineCode>kind</InlineCode> in the host
            result to <InlineCode>line</InlineCode>, <InlineCode>bar</InlineCode>, <InlineCode>area</InlineCode>,
            {" "}<InlineCode>donut</InlineCode>, or <InlineCode>pie</InlineCode>. Use donut and pie for
            nonnegative parts of a whole.
          </p>
        </Prose>
        <Code code={CHART_CODE} language="tsx" label="Map an authorized chart result to a Lapis node" />
        <Prose>
          <p>
            The workbench includes a reference message processor, result store, and compact query
            parser. If your app exposes a similar query tool, validate its parsed plan against your
            dataset and measure allowlist before executing it. Return a result ID and effective
            scope to the agent, and give the renderer the authorized data directly.
          </p>
        </Prose>
        <div><ButtonLink to="/experiments/a2ui" variant="outline">Open the A2UI workbench</ButtonLink></div>
      </DocSection>
    </DocPage>
  )
}
