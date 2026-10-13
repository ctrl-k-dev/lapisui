import { InfoIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { CodeBlock } from "@/components/code-block"
import { BulletList, DocPage, DocSection, InlineCode, Prose, Step, Steps } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const SETUP = `pnpm install
pnpm dev        # docs site
pnpm build      # build all packages
pnpm typecheck`

const ADD = `cd packages/react && pnpm dlx shadcn@latest add <component> -y`

const BARREL = `// packages/react/src/index.ts
export * from "./components/<component>";`

const REGISTRY = `// apps/docs/src/registry/components/<component>.tsx
import { Widget } from "@ctrl-k/lapis-react/components/<component>"
import { control, defineComponent, defineScenario, jsx } from "../define"

export const widgetDoc = defineComponent({
  slug: "<component>",
  name: "Widget",
  description: "One sentence shown on cards and under the title.",
  category: "Forms",
  tags: ["search", "keywords"],
  importPath: "@ctrl-k/lapis-react/components/<component>",
  imports: ["Widget"],
  usage: ["When to use it, in one line per point."],
  scenarios: [
    defineScenario({ id: "default", name: "Widget", controls: [/* … */], render, code }),
  ],
  a11y: { keyboard: [/* { key, action } */], aria: [/* … */], notes: [/* … */] },
})

// The file name must match the slug. The registry picks it up automatically;
// \`pnpm dev\` / \`pnpm build\` regenerate src/registry/meta.ts and scenarios.json.`

const TESTS = `pnpm test:unit                                      # tokens contrast + react component tests
pnpm --filter @ctrl-k/lapis-docs test:e2e          # screenshots + axe + docs smoke
pnpm --filter @ctrl-k/lapis-docs test:e2e:update   # regenerate screenshot baselines`

export function ContributingPage() {
  const meta = pageMeta("/guides/contributing")
  useDocumentTitle("Contributing", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="Contributing"
        description="Lapis is a pnpm monorepo. Components come from the shadcn/ui base-nova style on Base UI, live in packages/react, and are documented in apps/docs."
      />

      <DocSection id="setup" title="Set up" description="Requires Node 22+ and pnpm 12. All packages are ESM-only.">
        <CodeBlock code={SETUP} lang="bash" label="Development commands" />
      </DocSection>

      <DocSection id="add-component" title="Add a component">
        <Steps>
          <Step index={1} title="Generate it with the shadcn CLI">
            <Prose>
              <p>
                Run the CLI inside <InlineCode>packages/react</InlineCode>. Its{" "}
                <InlineCode>components.json</InlineCode> writes files to{" "}
                <InlineCode>src/components</InlineCode> with the package's import aliases.
              </p>
            </Prose>
            <CodeBlock code={ADD} lang="bash" label="Add a shadcn component" />
            <Prose>
              <p>
                Read the generated file. Keep semantic color utilities, use Base UI's{" "}
                <InlineCode>render</InlineCode> prop for custom triggers (not{" "}
                <InlineCode>asChild</InlineCode>), and give overlays a title.
              </p>
            </Prose>
          </Step>
          <Step index={2} title="Export it from the barrel">
            <CodeBlock code={BARREL} lang="ts" label="Barrel export" />
          </Step>
          <Step index={3} title="Document it in the registry">
            <Prose>
              <p>
                Each component has a registry entry that drives its page, playground controls, code
                sample and Accessibility tab. Every scenario becomes a{" "}
                <InlineCode>/preview/:slug/:scenarioId</InlineCode> route that the screenshot and axe
                suites visit; <InlineCode>scenarios.json</InlineCode> is regenerated on{" "}
                <InlineCode>dev</InlineCode> and <InlineCode>build</InlineCode>.
              </p>
            </Prose>
            <CodeBlock code={REGISTRY} label="Registry entry" />
          </Step>
          <Step index={4} title="Add a unit test">
            <Prose>
              <p>
                Add a Vitest file under <InlineCode>packages/react/src/components/__tests__</InlineCode>{" "}
                covering role and name, keyboard activation, disabled state and an axe check.
              </p>
            </Prose>
          </Step>
          <Step index={5} title="Regenerate baselines and run the suites">
            <CodeBlock code={TESTS} lang="bash" label="Test commands" />
            <Alert>
              <InfoIcon />
              <AlertTitle>Baselines are shared across platforms</AlertTitle>
              <AlertDescription>
                Screenshots have no platform suffix and were generated on macOS. If CI on Linux
                reports diffs, regenerate the baselines in the Playwright Docker image (see the repo
                README).
              </AlertDescription>
            </Alert>
          </Step>
        </Steps>
      </DocSection>

      <DocSection id="tokens" title="Change a token">
        <BulletList>
          <li>
            Add the value under <InlineCode>packages/tokens/tokens/primitive/</InlineCode> with{" "}
            <InlineCode>$value</InlineCode> and <InlineCode>$type</InlineCode>.
          </li>
          <li>
            If it's a themeable role, add it to both <InlineCode>semantic/light.json</InlineCode> and{" "}
            <InlineCode>semantic/dark.json</InlineCode> as an alias.
          </li>
          <li>
            Run <InlineCode>pnpm build && pnpm test</InlineCode>. Add a pair to{" "}
            <InlineCode>test/contrast.test.ts</InlineCode> for any new foreground/background role.
          </li>
        </BulletList>
      </DocSection>
    </DocPage>
  )
}
