import { Link } from "react-router"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { InfoIcon } from "lucide-react"
import { CodeBlock } from "@/components/code-block"
import { DocPage, InlineCode, Prose, Step, Steps } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const INSTALL = `pnpm add @ctrl-k/lapis
pnpm add -D tailwindcss @tailwindcss/vite`

const VITE = `// vite.config.ts
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
})`

const CSS_IMPORT = `// src/main.tsx
import "@ctrl-k/lapis/globals.css"`

const SOURCE = `/* src/app.css: only if your markup lives outside the Vite project root */
@import "@ctrl-k/lapis/globals.css";
@source "../../packages/*/src/**/*.{ts,tsx}";`

const PROVIDERS = `// src/main.tsx
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "@ctrl-k/lapis/globals.css"
import { Toaster, TooltipProvider } from "@ctrl-k/lapis"
import { App } from "./app"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TooltipProvider>
      {/* Toaster wraps ToastProvider and renders the toast viewport. */}
      <Toaster>
        <App />
      </Toaster>
    </TooltipProvider>
  </StrictMode>
)`

const USE = `// Import everything from the package root. Bundlers tree-shake unused components.
import { Button, toast } from "@ctrl-k/lapis"

// Per-component subpaths work too, e.g. for tools that don't tree-shake.
// import { Button } from "@ctrl-k/lapis/button"

export function SaveButton() {
  return <Button onClick={() => toast.add({ title: "Saved" })}>Save</Button>
}`

export function InstallationPage() {
  const meta = pageMeta("/guides/installation")
  useDocumentTitle("Installation", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="Installation"
        description="Lapis ships as ESM-only packages for React 19 and Tailwind CSS v4. Your app compiles Tailwind itself, so components and your own markup share one stylesheet."
      />

      <Steps>
        <Step index={1} title="Install the packages">
          <Prose>
            <p>
              <InlineCode>@ctrl-k/lapis</InlineCode> re-exports the components, tokens and fonts.
              React 19 and React DOM are peer dependencies.
            </p>
          </Prose>
          <CodeBlock code={INSTALL} lang="bash" label="Install commands" />
        </Step>

        <Step index={2} title="Add the Tailwind Vite plugin">
          <CodeBlock code={VITE} lang="ts" label="Vite config" />
        </Step>

        <Step index={3} title="Import the global stylesheet">
          <Prose>
            <p>
              <InlineCode>globals.css</InlineCode> imports Tailwind, the Lapis fonts and tokens, maps
              the tokens into Tailwind's theme, and sets base styles. Import it once, at your entry
              point.
            </p>
          </Prose>
          <CodeBlock code={CSS_IMPORT} label="Stylesheet import" />
          <Alert>
            <InfoIcon />
            <AlertTitle>Tailwind sources</AlertTitle>
            <AlertDescription>
              <p>
                The stylesheet already registers the component sources with{" "}
                <InlineCode>@source</InlineCode>, and Tailwind scans your Vite project root
                automatically. If classes used in another workspace package are missing, import
                the stylesheet from your own CSS file and add an{" "}
                <InlineCode>@source</InlineCode> line for that path.
              </p>
            </AlertDescription>
          </Alert>
          <CodeBlock code={SOURCE} lang="css" label="Extra Tailwind source" />
        </Step>

        <Step index={4} title="Wrap the app in providers">
          <Prose>
            <p>
              Tooltips share open and close delays through <InlineCode>TooltipProvider</InlineCode>.
              Toasts need <InlineCode>Toaster</InlineCode> mounted once; call{" "}
              <InlineCode>toast.add()</InlineCode> from anywhere. For light and dark themes, see{" "}
              <Link to="/guides/theming" className="font-medium text-primary underline underline-offset-4">
                Theming
              </Link>
              .
            </p>
          </Prose>
          <CodeBlock code={PROVIDERS} label="Provider setup" />
        </Step>

        <Step index={5} title="Use a component">
          <CodeBlock code={USE} label="Component usage" />
          <Prose>
            <p>
              Each{" "}
              <Link to="/components" className="font-medium text-primary underline underline-offset-4">
                component page
              </Link>{" "}
              has a playground, the import line, an API table and accessibility notes.
            </p>
          </Prose>
        </Step>
      </Steps>
    </DocPage>
  )
}
