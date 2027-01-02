import { Link } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Code } from "@ctrl-k/lapis-react/components/code"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const INSTALL_PNPM = `pnpm add -D oxlint @shadcn/lint @ctrl-k/lapis-oxlint-config`

const INSTALL_NPM = `npm install -D oxlint @shadcn/lint @ctrl-k/lapis-oxlint-config`

const CONFIG = `{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "extends": ["./node_modules/@ctrl-k/lapis-oxlint-config/index.json"],
  "settings": {
    "shadcn": {
      "ui": ["@ctrl-k/lapis", "@ctrl-k/lapis-react"],
      "themeImports": ["^@ctrl-k/lapis(-react|-tokens|-fonts)?(/|$)"]
    }
  },
  "ignorePatterns": ["dist/**"],
  "overrides": [
    {
      "files": ["src/components/ui/**"],
      "rules": {
        "shadcn/no-restyle": "off",
        "shadcn/no-arbitrary-values": "off",
        "shadcn/require-static-classes": "off",
        "lapis/no-dark-colors": "off"
      }
    }
  ]
}`

const OPTIONS = `{
  "extends": ["./node_modules/@ctrl-k/lapis-oxlint-config/index.json"],
  "settings": {
    "shadcn": {
      "ui": ["@ctrl-k/lapis", "@ctrl-k/lapis-react"],
      "themeImports": ["^@ctrl-k/lapis(-react|-tokens|-fonts)?(/|$)"],
      "note": "See DESIGN.md for approved exceptions."
    }
  },
  "rules": {
    "shadcn/no-raw-colors": "warn",
    "shadcn/no-arbitrary-values": ["warn", { "allow": ["layout"] }],
    "shadcn/no-restyle": [
      "error",
      {
        "allow": ["layout"],
        "contracts": [{ "pattern": "^Badge$", "allow": ["layout", "typography"] }]
      }
    ]
  }
}`

const SCRIPTS = `{
  "scripts": {
    "lint": "oxlint",
    "lint:fix": "oxlint --fix"
  }
}`

const VSCODE = `// .vscode/extensions.json
{
  "recommendations": ["oxc.oxc-vscode"]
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
    rule: "lapis/no-space-utilities",
    catches: "space-y-4, -space-x-2",
    why: "Use flex or grid with gap-*. Only class strings are checked, not prose.",
  },
  {
    rule: "lapis/no-as-child",
    catches: "<Button asChild>",
    why: "Lapis parts don't support asChild. Compose with the render prop instead.",
  },
  {
    rule: "lapis/no-dark-colors",
    catches: "dark:bg-zinc-900",
    why: "Semantic tokens already switch in dark mode. Use a token instead of a manual dark: color.",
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
        description="@ctrl-k/lapis-oxlint-config checks that app code uses Lapis the way it is designed: variants instead of overrides, tokens instead of raw values, and gap instead of space utilities."
      />

      <DocSection id="what" title="What it checks">
        <Prose>
          <p>
            The preset is an{" "}
            <a
              href="https://oxc.rs/docs/guide/usage/linter"
              className="font-medium text-primary underline underline-offset-4"
            >
              Oxlint
            </a>{" "}
            config. It loads{" "}
            <a
              href="https://github.com/shadcn-ui/lint"
              className="font-medium text-primary underline underline-offset-4"
            >
              @shadcn/lint
            </a>{" "}
            as a JS plugin for the design-system rules, a small <InlineCode>lapis</InlineCode> plugin
            for the conventions below, and Oxlint&apos;s built-in TypeScript, React (including the
            React Compiler rules such as <InlineCode>refs</InlineCode> and{" "}
            <InlineCode>set-state-in-effect</InlineCode>) and import rules. Each @shadcn/lint
            message names the variant, size or token to use instead, so people and coding agents
            can fix a finding without opening the docs.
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
            them. Card, Field, dialog and sheet sections, Tabs and the message scroller content
            accept spacing. Table cells accept typography, so a numeric column can use{" "}
            <InlineCode>font-mono</InlineCode>. Skeleton accepts shape, so a placeholder can be{" "}
            <InlineCode>rounded-full</InlineCode>.
          </p>
          <p>
            Frameless containers (Command, Empty, ScrollArea, ResizablePanelGroup, Accordion and
            InputGroup addons) accept a border and radius, so a page can frame them. Labels accept{" "}
            <InlineCode>font-normal</InlineCode> for checkbox and radio options. Collapsible parts
            have no styles of their own and accept any classes. <InlineCode>tabular-nums</InlineCode>{" "}
            is allowed everywhere. Colors stay with the component in every contract.
          </p>
        </Prose>
      </DocSection>

      <DocSection id="install" title="Install">
        <Code code={INSTALL_PNPM} language="bash" title="pnpm" />
        <Code code={INSTALL_NPM} language="bash" title="npm" />
        <Prose>
          <p>
            Requires Oxlint 1.80 or later (for JS plugins), @shadcn/lint 0.2.3 or later (for{" "}
            <InlineCode>themeImports</InlineCode>) and Node.js 20.19 or later. Install{" "}
            <InlineCode>@shadcn/lint</InlineCode> next to the preset so editors and package managers
            that don&apos;t hoist dependencies still find the plugin.
          </p>
        </Prose>
      </DocSection>

      <DocSection id="configure" title="Configure">
        <Code code={CONFIG} language="json" title=".oxlintrc.json" label="Oxlint config" />
        <Prose>
          <p>
            Oxlint resolves <InlineCode>extends</InlineCode> entries as file paths, not package
            names, so point it at the preset&apos;s <InlineCode>index.json</InlineCode> inside{" "}
            <InlineCode>node_modules</InlineCode>. The override turns the restyle rules off in the
            folder with your own wrapper components.
          </p>
          <p>
            Oxlint does not inherit <InlineCode>settings</InlineCode> through{" "}
            <InlineCode>extends</InlineCode>: rules and plugins come from the preset, settings
            don&apos;t. Copy the preset&apos;s <InlineCode>settings.shadcn</InlineCode> block as
            shown, and add your own entries to it.
          </p>
        </Prose>
        <Prose>
          <p>
            You don&apos;t need a <InlineCode>components.json</InlineCode>.{" "}
            <InlineCode>ui</InlineCode> tells @shadcn/lint that imports from{" "}
            <InlineCode>@ctrl-k/lapis</InlineCode> are design-system components. To suggest theme
            tokens, the linter reads the stylesheet that imports Tailwind. If you do have a{" "}
            <InlineCode>components.json</InlineCode>, it reads the file set in{" "}
            <InlineCode>tailwind.css</InlineCode>. That stylesheet is where you import{" "}
            <InlineCode>@ctrl-k/lapis/globals.css</InlineCode> (see{" "}
            <Link
              to="/guides/installation"
              className="font-medium text-primary underline underline-offset-4"
            >
              Installation
            </Link>
            ).
          </p>
          <p>
            Tokens from stylesheets in <InlineCode>node_modules</InlineCode> only count when the
            import matches <InlineCode>themeImports</InlineCode>. Without it, declaring one color
            token of your own (an <InlineCode>@theme</InlineCode> block next to the Lapis import)
            makes every Lapis token, such as <InlineCode>bg-primary</InlineCode>, look undeclared.
          </p>
        </Prose>
        <Code code={OPTIONS} language="json" title=".oxlintrc.json" label="Adjusting the preset" />
        <BulletList>
          <li>
            Severity: every rule is <InlineCode>&quot;error&quot;</InlineCode> by default. Set
            single rules to <InlineCode>&quot;warn&quot;</InlineCode> while adopting.
          </li>
          <li>
            Options: Oxlint replaces a rule&apos;s options when you set it again, so repeat them
            (<InlineCode>allow</InlineCode>, the preset&apos;s contracts) next to the new severity.
          </li>
          <li>
            Contracts: more <InlineCode>no-restyle</InlineCode> exceptions, matched by component
            name. List the preset&apos;s contracts too if you still want them.
          </li>
          <li>
            <InlineCode>settings.shadcn.note</InlineCode>: appended to every @shadcn/lint message,
            so agents find your rules.
          </li>
        </BulletList>
      </DocSection>

      <DocSection id="run" title="Run it">
        <Code code={SCRIPTS} language="json" label="package.json scripts" />
        <Prose>
          <p>
            In VS Code, install the Oxc extension (<InlineCode>oxc.oxc-vscode</InlineCode>). It
            picks up <InlineCode>.oxlintrc.json</InlineCode>, runs the JS plugins and shows findings
            as you type.
          </p>
        </Prose>
        <Code code={VSCODE} language="json" label="VS Code extensions" />
        <Prose>
          <p>Run it in CI after the typecheck:</p>
        </Prose>
        <Code code={CI} language="yaml" label="CI steps" />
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
