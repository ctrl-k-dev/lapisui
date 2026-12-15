// A whole document, server-rendered and then hydrated with hydrateRoot, the
// way TanStack Start and Next render the root route. It imports the built
// package (dist) through its `exports`, like a published consumer.
//
// The URL selects a setup, so the spec can show which ones hydrate cleanly:
//   (default)         <ThemeHtml className="font-sans">, the documented setup
//   ?root=html        a plain <html> instead of <ThemeHtml>
//   ?html=            className on <html> ("" for none; default "font-sans")
//   ?style=1          the head script also sets an inline color-scheme style
//   ?script=0         no pre-paint script
import { ThemeHtml, ThemeProvider, useHydrated, useTheme } from "@ctrl-k/lapis-react/theme-provider"
import { ThemeScript, getThemeScript } from "@ctrl-k/lapis-react/theme-script"
import { ThemeSwitch } from "@ctrl-k/lapis-react/theme-switch"

export type Setup = { plainHtml: boolean; htmlClass?: string; inlineStyle: boolean; script: boolean }

export function readSetup(search: string): Setup {
  const params = new URLSearchParams(search)
  return {
    plainHtml: params.get("root") === "html",
    htmlClass: (params.get("html") ?? "font-sans") || undefined,
    inlineStyle: params.get("style") === "1",
    script: params.get("script") !== "0",
  }
}

// What globals.css does for the page background and color scheme, without
// needing Tailwind here.
const CSS = `:root{color-scheme:light;background:rgb(255,255,255);color:rgb(0,0,0)}
.dark{color-scheme:dark;background:rgb(10,10,10);color:rgb(250,250,250)}`

// Runs right after the theme script, before <body> is parsed: records what
// the first paint will use.
const PROBE = `window.__firstPaint={className:document.documentElement.className,background:getComputedStyle(document.documentElement).backgroundColor,colorScheme:getComputedStyle(document.documentElement).colorScheme}`

// Only for the ?style=1 experiment: the shipped script plus an inline style.
const STYLE_SCRIPT = `${getThemeScript()};document.documentElement.style.colorScheme=document.documentElement.classList.contains("dark")?"dark":"light"`

function Status() {
  const { theme, resolvedTheme } = useTheme()
  const hydrated = useHydrated()
  return (
    <p data-testid="status" data-hydrated={hydrated} data-theme={theme} data-resolved={resolvedTheme}>
      {theme} / {resolvedTheme}
    </p>
  )
}

export function Document({ plainHtml, htmlClass, inlineStyle, script }: Setup) {
  const Html = plainHtml ? "html" : ThemeHtml
  return (
    <ThemeProvider>
      <Html lang="en" className={htmlClass}>
        <head>
          <meta charSet="utf-8" />
          <title>Theme SSR fixture</title>
          {script && !inlineStyle ? <ThemeScript /> : null}
          {script && inlineStyle ? <script dangerouslySetInnerHTML={{ __html: STYLE_SCRIPT }} /> : null}
          <style dangerouslySetInnerHTML={{ __html: CSS }} />
          <script dangerouslySetInnerHTML={{ __html: PROBE }} />
        </head>
        <body>
          <main>
            <ThemeSwitch label="Theme" labels={{ light: "Light", dark: "Dark", system: "System" }} />
            <Status />
          </main>
          <script type="module" src="/client.js" />
        </body>
      </Html>
    </ThemeProvider>
  )
}
