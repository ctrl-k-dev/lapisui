import { Link } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"
import { CodeBlock } from "@/components/code-block"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const PIPELINE = [
  {
    title: "1. Tokens",
    file: "packages/tokens/tokens/**",
    body: "DTCG JSON. Primitives hold raw values; semantic/light.json and semantic/dark.json alias them into roles.",
  },
  {
    title: "2. CSS variables",
    file: "@ctrl-k/lapis-tokens/css",
    body: "Style Dictionary writes :root (light roles, --radius, fonts, --lapis-* primitives) and a .dark override block.",
  },
  {
    title: "3. Tailwind theme",
    file: "@ctrl-k/lapis/globals.css",
    body: "@theme inline maps each variable to a utility: --color-primary: var(--primary) gives bg-primary, text-primary and so on.",
  },
] as const

const TOKEN_JSON = `// packages/tokens/tokens/semantic/light.json
{ "semantic": { "light": { "primary": { "$value": "{blue.700}" } } } }`

const GENERATED_CSS = `/* @ctrl-k/lapis-tokens/css (generated) */
:root {
  --primary: oklch(0.488 0.243 264);
  --radius: 0.5rem;
  --lapis-duration-fast: 100ms;
}
.dark {
  --primary: oklch(0.707 0.165 264);
}`

const THEME_INLINE = `/* @ctrl-k/lapis-react/globals.css */
@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  /* … */
}`

const OVERRIDE = `/* src/app.css */
@import "@ctrl-k/lapis/globals.css";

:root {
  --primary: oklch(0.5 0.2 150);
  --primary-foreground: oklch(0.985 0 0);
  --ring: oklch(0.5 0.2 150);
  --radius: 0.375rem;
}

.dark {
  --primary: oklch(0.75 0.17 150);
  --primary-foreground: oklch(0.2 0 0);
  --ring: oklch(0.75 0.17 150);
}`

const SCOPED = `{/* Re-theme one region: variables cascade. */}
<section style={{ "--primary": "oklch(0.55 0.22 25)" } as React.CSSProperties}>
  <Button>Uses the local primary</Button>
</section>

{/* Force dark mode on a band, whatever the page theme is. */}
<section className="dark bg-background text-foreground">…</section>`

const PROVIDER = `// theme-provider.tsx (the pattern this site uses)
type Theme = "light" | "dark" | "system"

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem("theme") as Theme) ?? "system"
  )

  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)")
    const apply = () => {
      const resolved = theme === "system" ? (media.matches ? "dark" : "light") : theme
      document.documentElement.classList.remove("light", "dark")
      document.documentElement.classList.add(resolved)
    }
    apply()
    if (theme !== "system") return
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [theme])

  const value = useMemo(() => ({
    theme,
    setTheme: (next: Theme) => {
      localStorage.setItem("theme", next)
      setTheme(next)
    },
  }), [theme])

  return <ThemeContext value={value}>{children}</ThemeContext>
}`

const NO_FLASH = `<!-- index.html: set the class before first paint to avoid a flash -->
<script>
  try {
    const stored = localStorage.getItem("theme")
    const dark = stored === "dark" ||
      (stored !== "light" && matchMedia("(prefers-color-scheme: dark)").matches)
    document.documentElement.classList.add(dark ? "dark" : "light")
  } catch {}
</script>`

export function ThemingPage() {
  const meta = pageMeta("/guides/theming")
  useDocumentTitle("Theming", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Getting started</Badge>}
        title="Theming"
        description="Components only read semantic CSS variables. Change a variable and every component that uses that role follows, in both themes."
      />

      <DocSection id="pipeline" title="From token to utility">
        <ol className="grid gap-4 md:grid-cols-3">
          {PIPELINE.map((stage) => (
            <li key={stage.title} className="flex">
              <Card size="sm" className="w-full">
                <CardHeader>
                  <CardTitle>
                    <h3>{stage.title}</h3>
                  </CardTitle>
                  <CardDescription>
                    <code className="text-xs break-all">{stage.file}</code>
                  </CardDescription>
                </CardHeader>
                <CardContent>{stage.body}</CardContent>
              </Card>
            </li>
          ))}
        </ol>
        <CodeBlock code={TOKEN_JSON} lang="json" label="Semantic token source" />
        <CodeBlock code={GENERATED_CSS} lang="css" label="Generated CSS variables" />
        <CodeBlock code={THEME_INLINE} lang="css" label="Tailwind theme mapping" />
        <Prose>
          <p>
            Semantic variables are unprefixed and follow the shadcn/ui contract (
            <InlineCode>--background</InlineCode>, <InlineCode>--primary</InlineCode>,{" "}
            <InlineCode>--sidebar-ring</InlineCode>…), so shadcn components work without remapping.
            The full list, with contrast ratios, is on{" "}
            <Link to="/foundations/colors" className="font-medium text-primary underline underline-offset-4">
              Colors
            </Link>
            .
          </p>
        </Prose>
      </DocSection>

      <DocSection
        id="overriding"
        title="Overriding variables"
        description="Redefine variables after importing globals.css. Override both :root and .dark."
      >
        <CodeBlock code={OVERRIDE} lang="css" label="Overriding theme variables" />
        <BulletList>
          <li>
            Override roles in pairs: <InlineCode>--primary</InlineCode> with{" "}
            <InlineCode>--primary-foreground</InlineCode>, and keep <InlineCode>--ring</InlineCode>{" "}
            visible. Check text pairs reach 4.5:1 and the ring 3:1 against the background.
          </li>
          <li>
            The status roles <InlineCode>--destructive</InlineCode> and{" "}
            <InlineCode>--success</InlineCode> have no foreground pair: components draw them as text
            on an 8% (light) or 10% (dark) tint of the same color. If you override one, check that
            text still reaches 4.5:1 over that tint on the background, card and muted surfaces.
          </li>
          <li>
            <InlineCode>--radius</InlineCode> drives every corner; see{" "}
            <Link
              to="/foundations/spacing-and-radius"
              className="font-medium text-primary underline underline-offset-4"
            >
              Spacing and radius
            </Link>
            .
          </li>
          <li>
            Shadows are variables too. Redefine <InlineCode>--shadow-raised</InlineCode>,{" "}
            <InlineCode>--shadow-floating</InlineCode>, <InlineCode>--shadow-overlay</InlineCode> and{" "}
            <InlineCode>--shadow-toast</InlineCode> in both <InlineCode>:root</InlineCode> and{" "}
            <InlineCode>.dark</InlineCode> (any CSS <InlineCode>box-shadow</InlineCode> list), and
            every component at that level follows. Keep each level visibly above the one below, and
            in dark mode keep the 1px top highlight or a border, because dark shadows barely show.
            See{" "}
            <Link
              to="/foundations/elevation"
              className="font-medium text-primary underline underline-offset-4"
            >
              Elevation
            </Link>
            .
          </li>
          <li>
            To change the defaults for every app, edit the token JSON and run{" "}
            <InlineCode>pnpm build && pnpm test</InlineCode> in <InlineCode>packages/tokens</InlineCode>
            . The contrast suite fails on any pair below its threshold.
          </li>
        </BulletList>
        <CodeBlock code={SCOPED} label="Scoped theming" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Card size="sm">
            <CardHeader>
              <CardTitle>
                <h3>Page theme</h3>
              </CardTitle>
              <CardDescription>Follows the toggle in the header.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button>Primary</Button>
              <Button variant="outline">Outline</Button>
            </CardContent>
          </Card>
          <div className="dark rounded-xl">
            <Card size="sm" className="h-full">
              <CardHeader>
                <CardTitle>
                  <h3>Forced dark band</h3>
                </CardTitle>
                <CardDescription>
                  Wrapped in <InlineCode>.dark</InlineCode>.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button>Primary</Button>
                <Button variant="outline">Outline</Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </DocSection>

      <DocSection
        id="dark-mode"
        title="Dark mode"
        description="Dark mode is class-based: put .dark on <html> (or any ancestor) and the .dark variable block applies. The dark: variant matches the same class."
      >
        <Prose>
          <p>
            Don't write <InlineCode>dark:</InlineCode> color overrides in components; semantic
            utilities such as <InlineCode>bg-background</InlineCode> already switch. Manage the class
            with a small provider that stores the choice and follows the system setting when the
            user picks "System".
          </p>
        </Prose>
        <CodeBlock code={PROVIDER} label="Theme provider pattern" />
        <CodeBlock code={NO_FLASH} lang="html" label="Inline script to avoid a theme flash" />
      </DocSection>
    </DocPage>
  )
}
