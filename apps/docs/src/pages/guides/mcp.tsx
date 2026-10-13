import { Link } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"
import { CodeBlock } from "@/components/code-block"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const CLAUDE_CODE = `claude mcp add lapis -- npx -y @ctrl-k/lapis-mcp`

const MCP_JSON = `{
  "mcpServers": {
    "lapis": {
      "command": "npx",
      "args": ["-y", "@ctrl-k/lapis-mcp"],
      "env": { "LAPIS_DOCS_URL": "https://lapis.example.com" }
    }
  }
}`

const VSCODE = `{
  "servers": {
    "lapis": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@ctrl-k/lapis-mcp"]
    }
  }
}`

const CODEX = `codex mcp add lapis -- npx -y @ctrl-k/lapis-mcp`

const HTTP = `npx @ctrl-k/lapis-mcp --http --port 3333
# MCP endpoint: http://localhost:3333/mcp`

const REPO = `{
  "mcpServers": {
    "lapis": { "command": "node", "args": ["packages/mcp/dist/cli.js"] }
  }
}`

const REGENERATE = `pnpm --filter @ctrl-k/lapis-docs mcp-index
pnpm --filter @ctrl-k/lapis-mcp build`

const EXAMPLE = `→ search({ query: "confirm before deleting", limit: 3 })
  1. component alert-dialog  "A modal dialog that interrupts the user to confirm an important or destructive action."
  2. component dialog        "A modal window over the page for focused tasks…"

→ get_component({ slug: "alert-dialog", include: ["usage", "code"] })
  import { AlertDialog, AlertDialogAction, … } from "@ctrl-k/lapis"
  <AlertDialog>…</AlertDialog>

→ review_code({ code: "<the generated component>" })
  Score 76/100: 2 error(s)
  error  composition/overlay-title  line 12  <AlertDialogContent> has no <AlertDialogTitle>…
  error  styling/no-raw-colors      line 18  "text-red-600" uses the raw palette. Use text-destructive…`

const TOOLS: { name: string; input: string; returns: string }[] = [
  {
    name: "list_components",
    input: "category?",
    returns: "Every component: slug, name, description, category, tags and the import line.",
  },
  {
    name: "get_component",
    input: "slug, include?",
    returns: "Usage guidance, anatomy, props, accessibility notes and scenarios with ready-to-paste code (imports included).",
  },
  {
    name: "search",
    input: "query, kinds?, limit?",
    returns: "Ranked components, guide sections, tokens and rules, each with a matching snippet and a docs URL.",
  },
  {
    name: "get_article",
    input: "slug",
    returns: "A guide, foundation or example page as text sections (e.g. ai, forms, colors, dashboard).",
  },
  {
    name: "get_tokens",
    input: "group?, theme?",
    returns: "Semantic tokens with light and dark values and their utilities, plus primitives.",
  },
  {
    name: "review_code",
    input: "code? or files?",
    returns: "Findings (rule, severity, line, message, suggestion, docs URL), a 0–100 score and the top suggestions.",
  },
]

const RESOURCES: { uri: string; description: string }[] = [
  { uri: "lapis://index", description: "Components, articles and rules at a glance." },
  { uri: "lapis://components/{slug}", description: "One component as Markdown." },
  { uri: "lapis://articles/{slug}", description: "One guide, foundation or example as Markdown." },
  { uri: "lapis://rules", description: "All usage rules with bad and good snippets." },
]

export function McpPage() {
  const meta = pageMeta("/guides/mcp")
  useDocumentTitle("MCP for agents", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="MCP for agents"
        description="@ctrl-k/lapis-mcp gives coding agents the Lapis docs, tokens and usage rules over the Model Context Protocol, and reviews the code they write against those rules."
      />

      <DocSection id="what" title="What it provides">
        <Prose>
          <p>
            The server answers from a prebuilt index of this site, so it works offline and needs no
            API keys. Agents can look up a component before using it, copy a scenario that already
            has the right imports, and check their output before handing it back.
          </p>
        </Prose>
        <BulletList>
          <li>All components from the registry, with props, anatomy, keyboard and ARIA notes, and scenario code.</li>
          <li>The guides, foundations and example apps as plain-text sections.</li>
          <li>Semantic and primitive tokens for light and dark.</li>
          <li>
            The usage rules from the{" "}
            <Link to="/guides/linting" className="font-medium text-primary underline underline-offset-4">
              lint preset
            </Link>{" "}
            and the shadcn composition rules, each with a bad and a good snippet.
          </li>
          <li>
            A <InlineCode>use-lapis</InlineCode> prompt with the import conventions, composition and
            accessibility rules, and a <InlineCode>review-with-lapis</InlineCode> prompt.
          </li>
        </BulletList>
      </DocSection>

      <DocSection id="setup" title="Set up your client">
        <Prose>
          <p>
            The server speaks stdio by default. Set <InlineCode>LAPIS_DOCS_URL</InlineCode> to where
            these docs are hosted so links in results point there (default{" "}
            <InlineCode>http://localhost:5173</InlineCode>).
          </p>
        </Prose>
        <CodeBlock code={CLAUDE_CODE} lang="bash" title="Claude Code" />
        <CodeBlock code={MCP_JSON} lang="json" title=".mcp.json" label="Claude Code project config" />
        <Prose>
          <p>
            Cursor reads the same shape from <InlineCode>.cursor/mcp.json</InlineCode>. VS Code
            uses <InlineCode>servers</InlineCode> with a <InlineCode>type</InlineCode>:
          </p>
        </Prose>
        <CodeBlock code={VSCODE} lang="json" title=".vscode/mcp.json" label="VS Code config" />
        <CodeBlock code={CODEX} lang="bash" title="Codex" />
        <Prose>
          <p>
            Codex stores this under <InlineCode>[mcp_servers.lapis]</InlineCode> in{" "}
            <InlineCode>~/.codex/config.toml</InlineCode>.
          </p>
        </Prose>
        <Prose>
          <p>For clients that connect over HTTP, run the Streamable HTTP transport:</p>
        </Prose>
        <CodeBlock code={HTTP} lang="bash" title="Streamable HTTP" />
        <Prose>
          <p>
            In this repository, the root <InlineCode>.mcp.json</InlineCode> points at the local
            build, so agents working on Lapis use the current index:
          </p>
        </Prose>
        <CodeBlock code={REPO} lang="json" title=".mcp.json" label="Repository config" />
      </DocSection>

      <DocSection id="tools" title="Tools">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Tool</TableHead>
              <TableHead>Input</TableHead>
              <TableHead>Returns</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {TOOLS.map((tool) => (
              <TableRow key={tool.name}>
                <TableCell className="align-top font-mono text-xs">{tool.name}</TableCell>
                <TableCell className="align-top font-mono text-xs">{tool.input}</TableCell>
                <TableCell className="align-top whitespace-normal">{tool.returns}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Resource</TableHead>
              <TableHead>Contents</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {RESOURCES.map((resource) => (
              <TableRow key={resource.uri}>
                <TableCell className="align-top font-mono text-xs">{resource.uri}</TableCell>
                <TableCell className="align-top whitespace-normal">{resource.description}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DocSection>

      <DocSection id="example" title="Example">
        <Prose>
          <p>An agent asked to add a delete confirmation might run:</p>
        </Prose>
        <CodeBlock code={EXAMPLE} lang="bash" label="Example tool calls" wrap />
      </DocSection>

      <DocSection id="index" title="How the index is built">
        <Prose>
          <p>
            <InlineCode>apps/docs/scripts/generate-mcp-index.mjs</InlineCode> loads the docs
            registry with Vite&apos;s <InlineCode>runnerImport</InlineCode>, evaluates every
            scenario&apos;s code with its default control values, renders each guide, foundation and
            example page with <InlineCode>renderToStaticMarkup</InlineCode>, splits the text at
            headings, and adds the tokens and rules. It writes{" "}
            <InlineCode>packages/mcp/data/index.json</InlineCode>, which is committed and ships with
            the package. The docs build runs it; after changing docs content, run:
          </p>
        </Prose>
        <CodeBlock code={REGENERATE} lang="bash" label="Regenerate the index" />
      </DocSection>

      <DocSection id="review" title="What review_code can and can't tell you">
        <BulletList>
          <li>
            It runs Oxlint with <InlineCode>@ctrl-k/lapis-oxlint-config</InlineCode> on the code,
            then parses the TSX for composition and accessibility checks lint can&apos;t express:
            overlay titles, labels for icon buttons and form controls, items outside their group,
            unknown exports and internal import paths.
          </li>
          <li>
            The checks are static and per file. It can&apos;t see props passed from another file,
            labels wired up at runtime, or how the page renders, so treat findings as a checklist,
            not a verdict.
          </li>
          <li>
            A high score is not an accessibility audit. Test with a keyboard and a screen reader,
            and run axe on the rendered page, as described in{" "}
            <Link to="/guides/accessibility" className="font-medium text-primary underline underline-offset-4">
              Accessibility
            </Link>
            .
          </li>
        </BulletList>
      </DocSection>
    </DocPage>
  )
}
