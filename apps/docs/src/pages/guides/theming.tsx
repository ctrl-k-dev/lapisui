import { Link } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"
import { ThemeSwitch } from "@ctrl-k/lapis-react/components/theme-switch"
import { CodeBlock } from "@/components/code-block"
import { BulletList, DocPage, DocSection, InlineCode, Prose } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { THEME_SCRIPT_SHA256 } from "@/lib/theme-script-hash"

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
  /* rounded-sm … rounded-4xl: steps of --radius, doubled where squircle corners are supported */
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

const SPA_VITE = `// vite.config.ts: put the script in <head> of index.html
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { themeScript } from "@ctrl-k/lapis/theme-script"

function lapisTheme(): Plugin {
  return {
    name: "lapis-theme-script",
    transformIndexHtml: () => [
      { tag: "script", children: themeScript, injectTo: "head-prepend" },
    ],
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), lapisTheme()],
})`

const SPA_MAIN = `// src/main.tsx
import { createRoot } from "react-dom/client"
import { ThemeProvider } from "@ctrl-k/lapis"

createRoot(document.getElementById("root")!).render(
  <ThemeProvider>
    <App />
  </ThemeProvider>
)`

const TANSTACK = `// src/routes/__root.tsx
import type { ReactNode } from "react"
import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router"
import { ThemeHtml, ThemeProvider, ThemeScript } from "@ctrl-k/lapis"

export const Route = createRootRoute({ shellComponent: RootDocument })

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ThemeHtml lang="en">
        <head>
          <ThemeScript />
          <HeadContent />
        </head>
        <body>
          {children}
          <Scripts />
        </body>
      </ThemeHtml>
    </ThemeProvider>
  )
}`

const NEXT = `// app/layout.tsx (a server component)
import type { ReactNode } from "react"
import { ThemeHtml, ThemeProvider, ThemeScript } from "@ctrl-k/lapis"

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ThemeHtml lang="en">
        <head>
          <ThemeScript />
        </head>
        <body>{children}</body>
      </ThemeHtml>
    </ThemeProvider>
  )
}`

const OPTIONS = `import { ThemeProvider, ThemeScript, type ThemeOptions } from "@ctrl-k/lapis"

// One object for both, so the script and the provider read the same key.
const theme = { storageKey: "acme-theme", defaultTheme: "dark" } satisfies ThemeOptions

<ThemeScript {...theme} />      // in <head>
<ThemeProvider {...theme}>…</ThemeProvider>`

const CSP = `import { createHash } from "node:crypto"
import { getThemeScript } from "@ctrl-k/lapis/theme-script"

const script = getThemeScript({ storageKey: "acme-theme" })
const hash = \`'sha256-\${createHash("sha256").update(script).digest("base64")}'\`
// Content-Security-Policy: script-src 'self' \${hash}`

const HYDRATION_WARNING = `A tree hydrated but some attributes of the server rendered HTML didn't match
the client properties. This won't be patched up. …

  <html
    lang="en"
-   className="dark"
  >`

const USE_THEME = `import { useHydrated, useTheme } from "@ctrl-k/lapis"

function Logo() {
  const { resolvedTheme } = useTheme()
  // resolvedTheme is "light" until hydration ends on a server-rendered page.
  const hydrated = useHydrated()
  if (!hydrated) return <LogoPlaceholder />
  return <img src={resolvedTheme === "dark" ? "/logo-dark.svg" : "/logo.svg"} alt="Acme" />
}`

const SWITCH = `import { useLingui } from "@lingui/react/macro"
import { ThemeSwitch } from "@ctrl-k/lapis"

function AppearanceSetting() {
  const { t } = useLingui()
  return (
    <ThemeSwitch
      label={t\`Theme\`}
      labels={{ light: t\`Light\`, dark: t\`Dark\`, system: t\`System\` }}
    />
  )
}`

const TONE_USAGE = `import { Badge, Card, Meter, ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis"

// The prop on a part
<Badge tone={2}>R42</Badge>

// Or data-tone on any wrapper: every part inside reads --tone
<td data-tone="2" className="rounded-md border-2 border-tone bg-tone/5">
  <Meter max={20} segments={[{ value: 12 }, { value: 3, pattern: "striped" }]}
    aria-label="Staging" aria-valuetext="15 of 20, 3 deploying" />
</td>

// Single, clearable, roving focus: a ToggleGroup with a tone per item
<ToggleGroup aria-label="Releases" value={picked} onValueChange={setPicked}>
  {releases.map((r) => (
    <ToggleGroupItem key={r.id} value={r.id} tone={toneOf(r.number)} variant="outline">
      R{r.number}
    </ToggleGroupItem>
  ))}
</ToggleGroup>`

const TONE_MIGRATION = `/* Before: the app derives its own colors from chart tokens */
[data-release-hue='0'] { --release: oklch(from var(--chart-4) min(l, 0.52) c h); }
[data-release-hue='1'] { --release: oklch(from var(--chart-1) min(l, 0.52) c h); }
[data-release-hue='2'] { --release: oklch(from var(--chart-3) min(l, 0.52) c h); }
[data-release-hue='3'] { --release: oklch(from var(--chart-5) min(l, 0.52) c h); }
.release-tile  { background-color: var(--release, …); color: var(--lapis-white); }
.release-frame { border-color: var(--release, var(--border));
                 background-color: color-mix(in oklch, var(--release, transparent) 6%, transparent); }
.release-bar   { width: var(--share); background-color: var(--release, …); }
.release-bar-moving { background-image: repeating-linear-gradient(45deg, var(--release) 0 2px, transparent 2px 4px); }

/* After: no app CSS for color. data-release-hue="0..3" becomes data-tone="4 1 3 5"
   (teal, blue, violet, pink; tone 2 is orange, which the app keeps for its emergency stop). */
// ReleaseTile:   <Badge tone={tone}>R{number}</Badge>
//                or a span with className="bg-tone text-tone-foreground" inside data-tone
// release-frame: className="border-2 border-tone bg-tone/5" on an element with data-tone
// release-bar:   <Meter max={total} segments={[{ value: on }, { value: deploying, pattern: "striped" }]} … />
// moving stripe: className="bg-stripes text-tone" (static; Lapis does not animate it)
// highlight ring: className="ring-3 ring-tone/50" inside data-tone`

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
            The status roles <InlineCode>--destructive</InlineCode>,{" "}
            <InlineCode>--success</InlineCode> and <InlineCode>--warning</InlineCode> have no
            foreground pair: components draw them as text on an 8% (light) or 10% (dark) tint of the
            same color. If you override one, check that text still reaches 4.5:1 over that tint on the background, card and muted surfaces.
          </li>
          <li>
            <InlineCode>--radius</InlineCode> drives every corner. Where the browser supports{" "}
            <InlineCode>corner-shape</InlineCode>, corners are squircles at twice the radius; other
            browsers keep circular corners at 1x. See{" "}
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
        id="categorical-tone"
        title="Categorical tone"
        description="Five accent colors for items that must be told apart: releases, teams, projects. Not for status."
      >
        <Prose>
          <p>
            <InlineCode>data-tone=&quot;1&quot;</InlineCode> to <InlineCode>&quot;5&quot;</InlineCode> on
            any element sets <InlineCode>--tone</InlineCode> from the{" "}
            <InlineCode>--tone-1</InlineCode> … <InlineCode>--tone-5</InlineCode> tokens, for that
            element and everything inside it. Tone N has the hue of <InlineCode>--chart-N</InlineCode>,
            at a lightness the token tests hold to 4.5:1 as text on the background and card, 4.5:1
            behind <InlineCode>--tone-foreground</InlineCode> text, and 3:1 as a graphic on{" "}
            <InlineCode>muted</InlineCode>, in both themes. The utilities <InlineCode>bg-tone</InlineCode>,{" "}
            <InlineCode>text-tone</InlineCode>, <InlineCode>border-tone</InlineCode>,{" "}
            <InlineCode>ring-tone</InlineCode> and <InlineCode>text-tone-foreground</InlineCode> read it
            (and fall back to <InlineCode>primary</InlineCode> outside a tone).
          </p>
          <p>
            Toggle, ToggleGroupItem, Badge, Meter and Card take a <InlineCode>tone</InlineCode> prop and
            also pick up a tone from an ancestor: an outline Toggle gets a tone border and fills with
            the tone while pressed, a default or outline Badge fills or borders with it, a Meter fills
            with it and Card frames with it. Status variants (destructive, success, warning) ignore
            it. Since the tone is not in <InlineCode>className</InlineCode>, the lint preset&apos;s
            &quot;className is layout&quot; rule has nothing to flag. An app color can join in:
            set <InlineCode>--tone</InlineCode> yourself next to any other{" "}
            <InlineCode>data-tone</InlineCode> value, such as <InlineCode>data-tone=&quot;&quot;</InlineCode>,
            and check its contrast.
          </p>
        </Prose>
        <div className="flex flex-wrap items-center gap-2">
          {([1, 2, 3, 4, 5] as const).map((tone) => (
            <Badge key={tone} tone={tone}>
              Tone {tone}
            </Badge>
          ))}
        </div>
        <CodeBlock code={TONE_USAGE} label="Using tones" />
        <Prose>
          <p>
            Migrating hand-made category colors, such as a pipelines UI that derives{" "}
            <InlineCode>--release</InlineCode> from chart tokens with a lightness clamp: replace the
            variable with <InlineCode>data-tone</InlineCode> and let the parts read it.
          </p>
        </Prose>
        <CodeBlock code={TONE_MIGRATION} label="Replacing app --release rules" />
      </DocSection>

      <DocSection
        id="dark-mode"
        title="Dark mode"
        description="Dark mode is class-based: .dark on <html> (or any ancestor) applies the .dark variable block, and the dark: variant matches the same class."
      >
        <Prose>
          <p>
            Don't write <InlineCode>dark:</InlineCode> color overrides in components; semantic
            utilities such as <InlineCode>bg-background</InlineCode> already switch. Lapis ships the
            pieces that manage the class:
          </p>
        </Prose>
        <BulletList>
          <li>
            <InlineCode>ThemeProvider</InlineCode> stores the choice (light, dark or system) in
            localStorage under <InlineCode>"lapis-theme"</InlineCode>, sets{" "}
            <InlineCode>light</InlineCode> or <InlineCode>dark</InlineCode> on{" "}
            <InlineCode>&lt;html&gt;</InlineCode>, follows the system setting live while the
            choice is system, and syncs across tabs. If storage is blocked (Safari private mode,
            Firefox with cookies blocked), the choice still works for the page.
          </li>
          <li>
            The pre-paint script (<InlineCode>&lt;ThemeScript /&gt;</InlineCode>, or the{" "}
            <InlineCode>themeScript</InlineCode> string) sets the class before the first paint, so a
            dark page never flashes light. It follows the same steps as the provider.
          </li>
          <li>
            <InlineCode>ThemeHtml</InlineCode> renders <InlineCode>&lt;html&gt;</InlineCode> for apps
            that render the whole document with React, so hydration doesn't warn. See below.
          </li>
          <li>
            <InlineCode>globals.css</InlineCode> sets <InlineCode>color-scheme</InlineCode> on{" "}
            <InlineCode>:root</InlineCode> and <InlineCode>.dark</InlineCode>, so scrollbars and
            native form controls follow the theme.
          </li>
          <li>
            The Dark Reader extension, and Website Dark Mode in Firefox for iOS, which uses the
            same engine, repaint pages that are already dark and hide patterned chart fills. If
            your app offers both themes, opt out with{" "}
            <InlineCode>{'<meta name="darkreader-lock">'}</InlineCode> in{" "}
            <InlineCode>&lt;head&gt;</InlineCode>.
          </li>
        </BulletList>

        <DocSection id="dark-mode-spa" level={3} title="Vite single-page app">
          <Prose>
            <p>
              Put the script in <InlineCode>&lt;head&gt;</InlineCode> of{" "}
              <InlineCode>index.html</InlineCode>, before any body content. A small inline plugin does it from the package, so
              the copy never goes stale. You can also paste the string; it only changes when Lapis
              changes it.
            </p>
          </Prose>
          <CodeBlock code={SPA_VITE} label="Injecting the script into index.html" />
          <Prose>
            <p>
              Then wrap the app in <InlineCode>ThemeProvider</InlineCode>. React renders into{" "}
              <InlineCode>#root</InlineCode> and never owns <InlineCode>&lt;html&gt;</InlineCode>, so
              there is nothing to hydrate and you don't need <InlineCode>ThemeHtml</InlineCode>.
            </p>
          </Prose>
          <CodeBlock code={SPA_MAIN} label="ThemeProvider in a single-page app" />
        </DocSection>

        <DocSection id="dark-mode-ssr" level={3} title="Server rendering: TanStack Start, Next">
          <Prose>
            <p>
              When React renders the whole document, wrap it in{" "}
              <InlineCode>ThemeProvider</InlineCode>, render <InlineCode>&lt;html&gt;</InlineCode> as{" "}
              <InlineCode>ThemeHtml</InlineCode>, and put <InlineCode>&lt;ThemeScript /&gt;</InlineCode>{" "}
              in <InlineCode>&lt;head&gt;</InlineCode>. It won't end up first: React hoists{" "}
              <InlineCode>meta</InlineCode>, <InlineCode>title</InlineCode>, stylesheet links and
              preloads above it, and Next adds its own async scripts. That's fine. It still runs before
              the browser parses <InlineCode>&lt;body&gt;</InlineCode>, and a render-blocking
              stylesheet ahead of it only delays it, not the first paint. The provider renders no DOM and doesn't touch{" "}
              <InlineCode>window</InlineCode>, <InlineCode>document</InlineCode> or storage on the
              server. <InlineCode>ThemeScript</InlineCode> has no{" "}
              <InlineCode>"use client"</InlineCode>, so it works in a Next server component.
            </p>
          </Prose>
          <CodeBlock code={TANSTACK} label="TanStack Start root route" />
          <CodeBlock code={NEXT} label="Next app router root layout" />
          <Prose>
            <p>
              TanStack Start's <InlineCode>ScriptOnce</InlineCode> works too, with the same first paint
              and no warnings. But it renders{" "}
              <InlineCode>{'themeScript + ";document.currentScript.remove()"'}</InlineCode> and adds a
              nonce when <InlineCode>router.options.ssr.nonce</InlineCode> is set, so its sha256 is not
              the one below. For a CSP that lists the hash, use{" "}
              <InlineCode>&lt;ThemeScript /&gt;</InlineCode>. If your server hashes the inline scripts
              of its built shell at startup, either gets the right hash.
            </p>
          </Prose>
          <Prose>
            <p>
              Pass classes for <InlineCode>&lt;html&gt;</InlineCode> to{" "}
              <InlineCode>ThemeHtml</InlineCode>'s <InlineCode>className</InlineCode>; it adds the
              theme class to them. React then owns the whole class attribute, so a class that other
              code adds to <InlineCode>&lt;html&gt;</InlineCode> directly is removed the next time the
              theme changes; route every <InlineCode>&lt;html&gt;</InlineCode> class through{" "}
              <InlineCode>className</InlineCode>. Most apps need none:{" "}
              <InlineCode>globals.css</InlineCode> already sets the font on{" "}
              <InlineCode>html</InlineCode> and the background on <InlineCode>body</InlineCode>.
            </p>
          </Prose>
        </DocSection>

        <DocSection id="dark-mode-hydration" level={3} title="Why ThemeHtml, and no suppressHydrationWarning">
          <Prose>
            <p>
              The script has to change <InlineCode>&lt;html&gt;</InlineCode> before React loads. React
              19 compares every attribute of a hydrated element with its props, extra attributes
              included. We checked React 19.3.0 (TanStack Start, Vite SSR) and Next 16.5 with its
              bundled React, in development and production builds, in Chromium and Firefox. With a
              plain <InlineCode>&lt;html&gt;</InlineCode> the development build logs this once per page
              load, whether or not you pass a <InlineCode>className</InlineCode>:
            </p>
          </Prose>
          <CodeBlock code={HYDRATION_WARNING} lang="sh" label="React's hydration warning" />
          <Prose>
            <p>
              With <InlineCode>className="font-sans"</InlineCode> the diff reads{" "}
              <InlineCode>+ className="font-sans"</InlineCode> /{" "}
              <InlineCode>- className="font-sans dark"</InlineCode>. Setting an inline{" "}
              <InlineCode>style="color-scheme: dark"</InlineCode> from the script adds a{" "}
              <InlineCode>style</InlineCode> line, which is why the script doesn't and{" "}
              <InlineCode>globals.css</InlineCode> sets <InlineCode>color-scheme</InlineCode> instead.
            </p>
            <p>
              <InlineCode>suppressHydrationWarning</InlineCode> on <InlineCode>&lt;html&gt;</InlineCode>{" "}
              would hide that message, and any real mismatch on the same element with it. Don't use
              it. <InlineCode>ThemeHtml</InlineCode> avoids the mismatch instead: while hydrating, it
              reads the class the script set and renders it, so its props match the DOM. After that it
              renders <InlineCode>resolvedTheme</InlineCode>. Apps that follow this guide get no
              hydration warnings; the docs e2e suite checks that in Chromium and Firefox.
            </p>
          </Prose>
        </DocSection>

        <DocSection id="dark-mode-use-theme" level={3} title="Reading the theme">
          <Prose>
            <p>
              <InlineCode>useTheme()</InlineCode> returns <InlineCode>theme</InlineCode> (the choice),{" "}
              <InlineCode>resolvedTheme</InlineCode> (<InlineCode>"light"</InlineCode> or{" "}
              <InlineCode>"dark"</InlineCode>), <InlineCode>forcedTheme</InlineCode> and{" "}
              <InlineCode>setTheme</InlineCode>. The server can't read localStorage or the system
              setting, so on a server-rendered page the server and the hydration pass see{" "}
              <InlineCode>theme = defaultTheme</InlineCode> with system resolving to light. The real
              values arrive in the render right after hydration, without a mismatch. With{" "}
              <InlineCode>createRoot</InlineCode> they are there from the first render.
            </p>
            <p>
              Prefer CSS for anything visual: <InlineCode>dark:</InlineCode> utilities and the token
              variables are right from the first paint. When markup must differ by theme, check{" "}
              <InlineCode>useHydrated()</InlineCode> and render a neutral placeholder until it is true.
            </p>
          </Prose>
          <CodeBlock code={USE_THEME} label="Theme-dependent markup" />
          <BulletList>
            <li>
              <InlineCode>forcedTheme</InlineCode> on the provider overrides the choice without storing
              it, for example on a page that is always dark. The script doesn't know about it, so such
              a page first paints in the stored theme and switches when it hydrates.
            </li>
            <li>
              <InlineCode>disableTransitionOnChange</InlineCode> turns off CSS transitions for a frame
              while the theme changes, so colors don't animate.
            </li>
          </BulletList>
        </DocSection>

        <DocSection id="dark-mode-options" level={3} title="Options and CSP">
          <Prose>
            <p>
              <InlineCode>storageKey</InlineCode> (default <InlineCode>"lapis-theme"</InlineCode>) and{" "}
              <InlineCode>defaultTheme</InlineCode> (default <InlineCode>"system"</InlineCode>) go to
              both the script and the provider. Share one object so they can't drift.
            </p>
          </Prose>
          <CodeBlock code={OPTIONS} label="Shared theme options" />
          <Prose>
            <p>
              The script is a fixed string for given options: no nonce, nothing per request. A strict
              CSP can allow it by hash. The default <InlineCode>themeScript</InlineCode> hashes to{" "}
              <InlineCode>{THEME_SCRIPT_SHA256}</InlineCode>; compute your own for custom options, or
              hash the inline scripts of your built shell at server start.
            </p>
          </Prose>
          <CodeBlock code={CSP} label="Hashing the script for a CSP" />
        </DocSection>

        <DocSection id="dark-mode-switch" level={3} title="Theme switch">
          <Prose>
            <p>
              <InlineCode>ThemeSwitch</InlineCode> is a ready-made light / dark / system control. It
              takes only translated text, so lingui's{" "}
              <InlineCode>no-unlocalized-strings</InlineCode> has nothing to flag. See{" "}
              <Link to="/components/theme-switch" className="font-medium text-primary underline underline-offset-4">
                Theme Switch
              </Link>
              .
            </p>
          </Prose>
          <ThemeSwitch label="Theme" labels={{ light: "Light", dark: "Dark", system: "System" }} />
          <CodeBlock code={SWITCH} label="ThemeSwitch with lingui" />
        </DocSection>
      </DocSection>
    </DocPage>
  )
}
