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

const INSTALL_PNPM = `pnpm add -D eslint @ctrl-k/lapis-eslint-config`

const INSTALL_NPM = `npm install -D eslint @ctrl-k/lapis-eslint-config`

const CONFIG = `// eslint.config.js
import { lapis } from "@ctrl-k/lapis-eslint-config"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  globalIgnores(["dist/**"]),
  lapis({
    files: ["src/**/*.{ts,tsx}"],
    // Your own wrapper components may restyle Lapis parts.
    componentDirs: ["src/components/ui/**"],
  }),
])`

const OPTIONS = `lapis({
  // Report findings as warnings while you clean up an existing app.
  severity: "warn",
  // Let a part take more than layout classes.
  contracts: [{ pattern: "^Badge$", allow: ["layout", "typography"] }],
  // Appended to every @shadcn/lint message, so agents find your rules.
  note: "See DESIGN.md for approved exceptions.",
})`

const SCRIPTS = `{
  "scripts": {
    "lint": "eslint .",
    "lint:fix": "eslint . --fix"
  }
}`

const VSCODE = `// .vscode/settings.json
{
  "eslint.useFlatConfig": true,
  "eslint.validate": ["javascript", "javascriptreact", "typescript", "typescriptreact"]
}`

const CI = `# .github/workflows/ci.yml
- run: pnpm install --frozen-lockfile
- run: pnpm typecheck
- run: pnpm lint`

const RULES: { rule: string; catches: string; why: string }[] = [
  {
    rule: "shadcn/no-restyle",
    catches: "<Button className=\"p-4 rounded-full\">",
    why: "Components own their spacing, shape and color. Use a variant or size; pages may only place them (margin, width, flex, grid).",
  },
  {
    rule: "shadcn/no-raw-colors",
    catches: "bg-blue-500, text-[#333]",
    why: "Colors come from semantic tokens, which switch in dark mode and keep their contrast pairs.",
  },
  {
    rule: "shadcn/no-arbitrary-values",
    catches: "p-[13px], text-[15px]",
    why: "Spacing, type and radius stay on the token scale. Layout values such as w-[320px] are allowed.",
  },
  {
    rule: "shadcn/no-inline-styles",
    catches: "style={{ color: \"red\" }}, <style>",
    why: "Styling goes through classes. For runtime values, set a CSS custom property.",
  },
  {
    rule: "shadcn/require-static-classes",
    catches: "className={`bg-${tone}`}",
    why: "Tailwind and the linter can only see complete class names. Map values to full class strings.",
  },
  {
    rule: "no-restricted-syntax",
    catches: "space-y-4, asChild, dark:bg-zinc-900",
    why: "Use flex or grid with gap-*, the Base UI render prop, and tokens instead of manual dark: colors.",
  },
  {
    rule: "no-restricted-imports",
    catches: "@ctrl-k/lapis-react/components/button",
    why: "Apps import from @ctrl-k/lapis. The React package is internal and its paths may change.",
  },
]

export function LintingPage() {
  const meta = pageMeta("/guides/linting")
  useDocumentTitle("Linting", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="Linting"
        description="@ctrl-k/lapis-eslint-config checks that app code uses Lapis the way it is designed: variants instead of overrides, tokens instead of raw values, and gap instead of space utilities."
      />

      <DocSection id="what" title="What it checks">
        <Prose>
          <p>
            The preset is an ESLint flat config. It bundles{" "}
            <a
              href="https://github.com/shadcn-ui/lint"
              className="font-medium text-primary underline underline-offset-4"
            >
              @shadcn/lint
            </a>{" "}
            for the design-system rules, plus typescript-eslint, react-hooks and react-refresh. Each
            @shadcn/lint message names the variant, size or token to use instead, so people and
            coding agents can fix a finding without opening the docs.
          </p>
        </Prose>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rule</TableHead>
              <TableHead>Catches</TableHead>
              <TableHead>Why</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {RULES.map((row) => (
              <TableRow key={row.rule}>
                <TableCell className="align-top font-mono text-xs">{row.rule}</TableCell>
                <TableCell className="align-top font-mono text-xs">{row.catches}</TableCell>
                <TableCell className="align-top whitespace-normal">{row.why}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Prose>
          <p>
            Some parts are meant to be adjusted by the caller, so the preset ships contracts for
            them. Card, Field, Collapsible, dialog and sheet sections accept spacing. Table cells
            accept typography, so a numeric column can use <InlineCode>font-mono</InlineCode>.
            Skeleton accepts shape, so a placeholder can be <InlineCode>rounded-full</InlineCode>.
          </p>
        </Prose>
      </DocSection>

      <DocSection id="install" title="Install">
        <CodeBlock code={INSTALL_PNPM} lang="bash" title="pnpm" />
        <CodeBlock code={INSTALL_NPM} lang="bash" title="npm" />
        <Prose>
          <p>Requires ESLint 9.30 or later and Node.js 20.19 or later.</p>
        </Prose>
      </DocSection>

      <DocSection id="configure" title="Configure">
        <CodeBlock code={CONFIG} lang="ts" label="ESLint config" />
        <Prose>
          <p>
            You don&apos;t need a <InlineCode>components.json</InlineCode>. The preset tells
            @shadcn/lint that imports from <InlineCode>@ctrl-k/lapis</InlineCode> are design-system
            components. To suggest theme tokens, the linter reads the stylesheet that imports
            Tailwind. If you do have a <InlineCode>components.json</InlineCode>, it reads the file
            set in <InlineCode>tailwind.css</InlineCode>. That stylesheet is where you import{" "}
            <InlineCode>@ctrl-k/lapis/globals.css</InlineCode> (see{" "}
            <Link
              to="/guides/installation"
              className="font-medium text-primary underline underline-offset-4"
            >
              Installation
            </Link>
            ).
          </p>
        </Prose>
        <CodeBlock code={OPTIONS} lang="ts" label="Preset options" />
        <BulletList>
          <li>
            <InlineCode>severity</InlineCode>: <InlineCode>&quot;error&quot;</InlineCode> by
            default. Use <InlineCode>&quot;warn&quot;</InlineCode> while adopting.
          </li>
          <li>
            <InlineCode>componentDirs</InlineCode>: folders with your own wrapper components. The
            restyle rules are off there.
          </li>
          <li>
            <InlineCode>contracts</InlineCode>: more <InlineCode>no-restyle</InlineCode>{" "}
            exceptions, matched by component name.
          </li>
          <li>
            <InlineCode>restrictDeepImports</InlineCode>, <InlineCode>react</InlineCode>,{" "}
            <InlineCode>typescript</InlineCode>: turn parts of the preset off.
          </li>
        </BulletList>
      </DocSection>

      <DocSection id="run" title="Run it">
        <CodeBlock code={SCRIPTS} lang="json" label="package.json scripts" />
        <Prose>
          <p>
            In VS Code, install the ESLint extension. It picks up{" "}
            <InlineCode>eslint.config.js</InlineCode> and shows findings as you type.
          </p>
        </Prose>
        <CodeBlock code={VSCODE} lang="json" label="VS Code settings" />
        <Prose>
          <p>Run it in CI after the typecheck:</p>
        </Prose>
        <CodeBlock code={CI} lang="yaml" label="CI steps" />
        <Prose>
          <p>
            If coding agents work in the repo, add a line to <InlineCode>AGENTS.md</InlineCode>{" "}
            such as &ldquo;After UI changes, run <InlineCode>pnpm lint</InlineCode> and fix all
            errors.&rdquo;
          </p>
        </Prose>
      </DocSection>
    </DocPage>
  )
}
