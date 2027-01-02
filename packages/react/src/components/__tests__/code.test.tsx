import { StrictMode } from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { dracula, githubDarkDefault, githubLightDefault, lightPlus } from "@pierre/highlights/themes"

import type * as CodeModule from "@ctrl-k/lapis-react/components/code"
import type { CodeTheme } from "@ctrl-k/lapis-react/components/code"
import { stylesOf } from "@ctrl-k/lapis-react/lib/code-theme"

import { expectNoAxeViolations } from "./axe"
import { stubClipboard } from "./clipboard"

/** Fresh modules, so no highlighter is loaded yet. */
async function importCode() {
  vi.resetModules()
  const { Code } = (await import("@ctrl-k/lapis-react/components/code")) as typeof CodeModule
  return Code
}

let Code: (typeof CodeModule)["Code"]
beforeEach(async () => {
  Code = await importCode()
})
afterEach(() => {
  vi.doUnmock("@pierre/highlights/core")
  vi.doUnmock("@ctrl-k/lapis-react/lib/code-highlight-all")
  vi.restoreAllMocks()
})

const text = () => document.querySelector("[data-slot=code-text]")!.textContent
const figure = () => document.querySelector<HTMLElement>("[data-slot=code]")!
const rows = () => [...document.querySelectorAll<HTMLElement>("[data-slot=code-line]")]
/** `[text, role]` of every highlighted stretch. */
const tokens = () =>
  [...document.querySelectorAll("[data-slot=code-token]")].map((el) => [
    el.textContent,
    /text-syntax-(\w+)/.exec(el.className)?.[1],
  ])
const highlighted = () => waitFor(() => expect(figure()).toHaveAttribute("data-highlighted"), { timeout: 5_000 })
const numbered = (n: number, line = (i: number) => `const v${i} = ${i}`) =>
  Array.from({ length: n }, (_, i) => line(i)).join("\n")

describe("highlighting", () => {
  it("shows plain text, then the same text highlighted", async () => {
    const code = 'const a = "x" // note\n<b>\n'
    render(<Code code={code} language="TSX" />)
    expect(text()).toBe(code)
    expect(tokens()).toEqual([])
    await highlighted()
    expect(text()).toBe(code)
    expect(tokens()).toContainEqual(["const ", "keyword"])
    expect(tokens()).toContainEqual(['"x" ', "string"])
    expect(tokens()).toContainEqual(["// note", "comment"])
    expect(document.querySelector("code b")).toBeNull()
  })

  it("highlights languages embedded in HTML", async () => {
    render(<Code code="<style>a { color: red }</style><script>const a = 1</script>" language="html" />)
    await highlighted()
    expect(tokens()).toContainEqual(["const ", "keyword"])
    expect(tokens()).toContainEqual(["color", "property"])
  })

  it("loads a language without a module of its own, by alias", async () => {
    render(<Code code="local a = 1 -- note" language="Lua" />)
    await highlighted()
    expect(screen.getByText("Lua")).toBeInTheDocument()
    expect(tokens()).toContainEqual(["-- note", "comment"])
  })

  it("keeps an unknown language plain and shows its name as given", async () => {
    render(<Code code="const a = 1" language="Foo-Lang" />)
    const { loadHighlighter } = await import("@ctrl-k/lapis-react/lib/code-highlight")
    await act(() => loadHighlighter("Foo-Lang", false))
    expect(screen.getByText("Foo-Lang")).toBeInTheDocument()
    expect(figure()).not.toHaveAttribute("data-highlighted")
    expect(text()).toBe("const a = 1")
  })

  it.each(["text", "ansi", "constructor"])("has no highlighter for %s", async (language) => {
    const { getHighlighter, loadHighlighter } = await import("@ctrl-k/lapis-react/lib/code-highlight")
    await loadHighlighter(language, false)
    expect(getHighlighter(language, false)).toBeUndefined()
  })

  it("stays plain when loading fails, warns once and tries again on the next mount", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.doMock("@pierre/highlights/core", () => ({
      createHighlighter: () => Promise.reject(new Error("wasm-unsafe-eval")),
    }))
    Code = await importCode()
    const { unmount } = render(<Code code="const a = 1" language="ts" />)
    await waitFor(() => expect(warn).toHaveBeenCalledOnce())
    expect(warn.mock.calls[0]![0]).toContain("wasm-unsafe-eval")
    expect(text()).toBe("const a = 1")
    unmount()
    render(<Code code="const a = 1" language="ts" />)
    const { loadHighlighter } = await import("@ctrl-k/lapis-react/lib/code-highlight")
    await act(() => loadHighlighter("ts", false))
    expect(warn).toHaveBeenCalledOnce()
    expect(figure()).not.toHaveAttribute("data-highlighted")
  })

  it("never shows another language's or text's tokens", async () => {
    const { rerender } = render(<Code code="# note" language="python" />)
    // Python is still loading, and its result must not reach the CSS that replaced it.
    rerender(<Code code="a { color: red }" language="css" />)
    await highlighted()
    expect(tokens()).toContainEqual(["color", "property"])
    rerender(<Code code="# note" language="python" />)
    await highlighted()
    expect(tokens()).toEqual([["# note", "comment"]])
    rerender(<Code code="# note" />)
    expect(tokens()).toEqual([])
  })

  it("highlights streamed text at once and keeps the finished lines' elements", async () => {
    const { rerender } = render(<Code code={"const a = 1\n"} language="ts" />)
    await highlighted()
    const first = rows()[0]!.firstChild
    rerender(<Code code={'const a = 1\nconst b = "x'} language="ts" />)
    expect(tokens()).toContainEqual(['"x', "string"])
    expect(rows()[0]!.firstChild).toBe(first)
  })

  it("leaves very long lines plain", async () => {
    render(<Code code={`const a = 1\n${"a=1;".repeat(1_000)}`} language="js" />)
    await highlighted()
    expect(rows()[0]!.querySelectorAll("[data-slot=code-token]").length).toBeGreaterThan(0)
    expect(rows()[1]!.querySelector("[data-slot=code-token]")).toBeNull()
    expect(rows()[1]!.textContent).toHaveLength(4_000)
  })
})

describe("theme", () => {
  const colors = (name: string) =>
    [...document.querySelectorAll<HTMLElement>("[data-slot=code-token]")].map((el) => [
      el.textContent,
      el.style.getPropertyValue(name),
    ])

  /** Colors on one element, so a theme is easy to tell from another. */
  const theme = (keyword: string): CodeTheme => ({
    light: { style: { background: "#fff", foreground: "#111", syntax: { keyword } } },
    dark: { style: { background: "#000", foreground: "#eee", syntax: { keyword: "#99f" } } },
  })

  it.each([
    [githubLightDefault, githubDarkDefault],
    [lightPlus, dracula],
  ])("has the colors and the fonts of $name and its dark pair", async (light, dark) => {
    const { codeToTokens, tokenNames } = await import("@pierre/highlights")
    // Assignable without a cast.
    const styles = stylesOf({ light, dark })
    const samples = {
      tsx: "/** @param {string} a */\nconst a: Map<string> = <B c=\"\\n\" d={/x+/g}>{f(1, true, null, this.b)} & c</B> // x",
      css: "@media print { .a#b:hover > p { color: #fff; width: calc(1px + var(--x)) !important } }",
      markdown: "# Title\n*a* **b** ***c*** ~~d~~ [e](https://f.g)\n- `h`\n> i",
      python: "@d\nclass A(B):\n    def f(self, x: int = 1) -> None:\n        return f'{x}'",
      diff: "-a\n+b\n c",
      rust: "enum A { B(u8) }\nimpl A { fn f<'a>(&self) -> &'a str { \"x\" } }",
    }
    const scopes = Object.fromEntries(tokenNames.map((name) => [name, { color: name }]))
    for (const [lang, code] of Object.entries(samples) as [keyof typeof samples, string][]) {
      const named = codeToTokens(code, {
        lang,
        theme: { name: "s", appearance: "light", cssVariables: { prefix: "" }, style: { syntax: scopes } },
      }).tokens.flat()
      for (const [side, theme] of [["light", light], ["dark", dark]] as const) {
        const fg = theme.style["editor.foreground"]
        const expected = codeToTokens(code, { lang, theme }).tokens.flat()
        expect(named).toHaveLength(expected.length)
        named.forEach((token, i) => {
          const style = styles(token.color!.slice(4, -1))
          const want = expected[i]!
          const where = `${lang} ${side} ${token.color} ${token.content}`
          const color = style?.[side]
          // The package writes `#008000FF` as `#008000`.
          expect((!color || color === "var(--foreground)" ? fg : color)?.toLowerCase().replace(/^(#.{6})ff$/, "$1"), where).toBe(want.color)
          const classes = style?.className.split(" ") ?? []
          const font = (on: string, off: string) =>
            side === "light" || !classes.some((c) => c === `dark:${on}` || c === `dark:${off}`)
              ? classes.includes(on)
              : classes.includes(`dark:${on}`)
          expect(font("italic", "not-italic"), where).toBe(((want.fontStyle ?? 0) & 1) > 0)
          expect(font("font-bold", "font-normal"), where).toBe(((want.fontStyle ?? 0) & 2) > 0)
        })
      }
    }
  })

  it("resolves colors and fonts for each mode", () => {
    const styles = stylesOf({
      light: { style: { syntax: { keyword: { color: "#00f", font_weight: 700 }, comment: "#777", string: null } } },
      dark: { style: { syntax: { "keyword.import": { font_style: "italic" }, keyword: "#99f", number: { color: null } } } },
    })
    expect(styles("keyword.import")).toEqual({
      className: "text-(--code-light) dark:text-(--code-dark) font-bold dark:font-normal dark:italic",
      light: "#00f",
      dark: "#99f",
    })
    // No color in a mode is the text color.
    expect(styles("comment.doc")).toMatchObject({ light: "#777", dark: "var(--foreground)" })
    expect(styles("string")).toBeUndefined()
    expect(styles("number")).toBeUndefined()
    // Not a property of the object's prototype.
    expect(styles("constructor")).toBeUndefined()
  })

  it("has the theme's text and background, and Lapis's where a mode has none", () => {
    const light = { style: { "editor.background": "#fefefe", background: "#aaa", text: "#121212", foreground: "#bbb" } }
    const { rerender } = render(<Code code="a" theme={{ light, dark: { style: {} } }} />)
    const variable = (name: string) => figure().style.getPropertyValue(name)
    expect(variable("--code-light-background")).toBe("#fefefe")
    expect(variable("--code-light-foreground")).toBe("#121212")
    expect(variable("--code-dark-background")).toBe("")
    expect(figure()).toHaveClass("not-dark:bg-background", "bg-muted/50", "text-foreground")
    expect(figure()).not.toHaveClass("dark:bg-background")
    rerender(<Code code="a" />)
    expect(figure()).toHaveClass("bg-muted/50", "text-foreground")
    expect(variable("--code-light-background")).toBe("")
  })

  it("resolves the same colors once, also for a theme written in place", () => {
    const { light, dark } = theme("#00f")
    const styles = stylesOf({ light, dark })
    expect(stylesOf({ light, dark })).toBe(styles)
    // And lines compare these, so they don't render again.
    expect(styles("keyword")).toBe(styles("keyword.import"))
    expect(stylesOf({ light, dark: light })).not.toBe(styles)
  })

  it("changes the colors at once, and keeps every line's element", async () => {
    const { rerender } = render(<Code code="const a = 1" language="ts" />)
    await highlighted()
    const row = rows()[0]
    expect(tokens()[0]).toEqual(["const ", "keyword"])
    rerender(<Code code="const a = 1" language="ts" theme={theme("#00f")} />)
    expect(colors("--code-light")[0]).toEqual(["const ", "#00f"])
    expect(colors("--code-dark")[0]).toEqual(["const ", "#99f"])
    rerender(<Code code="const a = 1" language="ts" theme={theme("#f00")} />)
    expect(colors("--code-light")[0]).toEqual(["const ", "#f00"])
    rerender(<Code code="const a = 1" language="ts" />)
    expect(tokens()[0]).toEqual(["const ", "keyword"])
    expect(rows()[0]).toBe(row)
  })

  it("keeps the scroll position and the colors of a large file", async () => {
    const code = numbered(10_000)
    const { container, rerender } = render(<Code code={code} language="ts" />)
    await highlighted()
    const pre = container.querySelector("pre")!
    pre.scrollTop = 100_000
    fireEvent.scroll(pre)
    await waitFor(() => expect(tokens().length).toBeGreaterThan(50))
    const shown = rows().map((row) => row.dataset.index)
    rerender(<Code code={code} language="ts" theme={theme("#00f")} />)
    expect(colors("--code-light")[0]![1]).toBe("#00f")
    expect(container.querySelector("pre")).toBe(pre)
    expect(pre.scrollTop).toBe(100_000)
    expect(rows().map((row) => row.dataset.index)).toEqual(shown)
  })
})

describe("mode", () => {
  it("leaves the page's mode alone with auto, as without the prop", async () => {
    const { container, rerender } = render(<Code code="const a = 1" language="ts" title="a.ts" />)
    await highlighted()
    const omitted = container.innerHTML
    expect(omitted).not.toMatch(/class="[^"]*(?<=["\s])(light|dark)(?=["\s])/)
    rerender(<Code code="const a = 1" language="ts" title="a.ts" mode="auto" />)
    expect(container.innerHTML).toBe(omitted)
    expect(renderToString(<Code code="a" mode="auto" />)).toBe(renderToString(<Code code="a" />))
  })

  it.each([undefined, { light: githubLightDefault, dark: githubDarkDefault }])("is in the server's HTML", (theme) => {
    for (const mode of ["light", "dark"] as const) {
      const html = renderToString(<Code code="a" theme={theme} mode={mode} />)
      expect(/^<figure[^>]*class="([^"]*)"/.exec(html)![1]!.split(" ")).toContain(mode)
    }
  })

  it("changes without a new line element, lexing or scroll position", async () => {
    const code = numbered(10_000)
    const { container, rerender } = render(<Code code={code} language="ts" />)
    await highlighted()
    const pre = container.querySelector("pre")!
    pre.scrollTop = 100_000
    fireEvent.scroll(pre)
    await waitFor(() => expect(tokens().length).toBeGreaterThan(50))
    const before = rows()
    const shown = container.querySelector("code")!.innerHTML
    for (const mode of ["dark", "light", "auto"] as const) {
      rerender(<Code code={code} language="ts" mode={mode} />)
      expect(rows()).toEqual(before)
      expect(container.querySelector("code")!.innerHTML).toBe(shown)
      expect(pre.scrollTop).toBe(100_000)
    }
  })
})

describe("text", () => {
  it.each([
    ["empty", "", 1],
    ["trailing newline", "a\nb\n", 2],
    ["blank last line", "a\n\n", 2],
    ["CRLF", "const a = `\r\n\r\n` // x\r\n", 3],
    ["lone CR", "a\rb\n'c'", 2],
    ["lone surrogate and NUL", "const a = '\ud800\0😀'", 1],
    ["escape codes", "\u001b[31mred\u001b[0m", 1],
  ])("keeps and numbers %s", async (_name, code, count) => {
    render(<Code code={code} language="ts" showLineNumbers />)
    expect(text()).toBe(code)
    expect(rows().map((row) => row.dataset.line)).toEqual(Array.from({ length: count }, (_, i) => String(i + 1)))
    if (code) await highlighted()
    expect(text()).toBe(code)
  })

  it("copies the exact text with the button", async () => {
    const user = userEvent.setup()
    const writeText = stubClipboard()
    const code = "<example>\r\n\n"
    const { container } = render(<Code code={code} language="html" showLineNumbers copyLabel="Copy example" />)
    await highlighted()
    await user.tab()
    const copy = screen.getByRole("button", { name: "Copy example" })
    expect(copy).toHaveFocus()
    await user.keyboard("{Enter}")
    expect(writeText).toHaveBeenCalledExactlyOnceWith(code)
    expect(screen.getByRole("status")).toHaveTextContent("Copied")
    await expectNoAxeViolations(container)
  })
})

it("renders on the server and hydrates, and highlights after that", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {})
  const element = <Code code="const a = 1" language="ts" title="a.ts" />
  // A highlighter that has already loaded must not change the first render.
  const { loadHighlighter } = await import("@ctrl-k/lapis-react/lib/code-highlight")
  await loadHighlighter("ts", false)
  const container = document.body.appendChild(document.createElement("div"))
  container.innerHTML = renderToString(element)
  expect(text()).toBe("const a = 1")
  expect(tokens()).toEqual([])
  const root = await act(async () => hydrateRoot(container, element))
  await highlighted()
  expect(error).not.toHaveBeenCalled()
  act(() => root.unmount())
  container.remove()
})

describe("large files", () => {
  const LINE = 22.75
  const scroll = (top: number) => {
    const pre = document.querySelector("pre")!
    pre.scrollTop = top
    fireEvent.scroll(pre)
  }
  const indexes = () => rows().map((row) => Number(row.dataset.index))

  it("renders 500 lines in full and virtualizes 501", () => {
    const { rerender } = render(<Code code={numbered(500)} />)
    expect(rows()).toHaveLength(500)
    expect(document.querySelector("pre")).not.toHaveAttribute("data-virtual")
    rerender(<Code code={numbered(501)} />)
    expect(document.querySelector("pre")).toHaveAttribute("data-virtual")
    expect(rows().length).toBeLessThan(70)
  })

  it("mounts only the lines in view, and the last ones at the end", async () => {
    const count = 100_000
    const code = numbered(count)
    render(<Code code={code} language="ts" showLineNumbers />)
    await highlighted()
    expect(indexes()[0]).toBe(0)
    scroll(16 + LINE * 50_000)
    expect(rows().length).toBeLessThan(70)
    expect(indexes()).toContain(50_000)
    expect(indexes()).not.toContain(0)
    const row = rows().find((r) => r.dataset.index === "50000")!
    expect(row.textContent).toBe("const v50000 = 50000\n")
    expect(row.dataset.line).toBe("50001")
    // Plain at first, then highlighted once the lexer gets there.
    await waitFor(() => expect(row.querySelector(".text-syntax-keyword")).toHaveTextContent("const"))
    scroll(32 + LINE * count - 512)
    expect(indexes().at(-1)).toBe(count - 1)
  })

  it("reaches the last line of a file taller than a browser allows an element to be", () => {
    render(<Code code={"\n".repeat(1_000_000)} />)
    const text = document.querySelector<HTMLElement>("[data-slot=code-text]")!
    expect(text.style.getPropertyValue("--code-height")).toBe("15000000px")
    scroll(15_000_000 - 512)
    expect(indexes().at(-1)).toBe(999_999)
  })

  it("renders its first screen on the server", () => {
    const html = renderToString(<Code code={numbered(10_000)} />)
    expect(html).toContain("const v0 = 0")
    expect(html.match(/data-slot="code-line"/g)!.length).toBeLessThan(70)
  })

  it("virtualizes long text with few line breaks, but not a few huge lines", () => {
    const { rerender } = render(<Code code={numbered(100, () => "x".repeat(1_500))} />)
    expect(document.querySelector("pre")).toHaveAttribute("data-virtual")
    rerender(<Code code={"x".repeat(200_000)} language="js" />)
    expect(document.querySelector("pre")).not.toHaveAttribute("data-virtual")
    expect(text()).toHaveLength(200_000)
  })

  it("keeps up with text that is streamed, replaced and unmounted", async () => {
    const code = numbered(6_000)
    const { rerender, unmount } = render(
      <StrictMode>
        <Code code={code} language="ts" />
      </StrictMode>
    )
    const show = (next: string) =>
      rerender(
        <StrictMode>
          <Code code={next} language="ts" />
        </StrictMode>
      )
    await highlighted()
    scroll(1e9)
    await waitFor(() => expect(tokens().at(-1)).toEqual(["5999", "constant"]))
    show(`${code}0 // note\n/* more`)
    expect(rows().at(-2)!.textContent).toBe("const v5999 = 59990 // note\n")
    await waitFor(() => expect(tokens().slice(-2)).toEqual([["// note", "comment"], ["/* more", "comment"]]))
    show(numbered(6_000, () => "# no"))
    expect(rows().at(-1)!.textContent).toBe("# no")
    expect(tokens().flat()).not.toContain("// note")
    unmount()
  })

  it("keeps the selected lines mounted and copies what has scrolled away", () => {
    const code = numbered(5_000)
    const { container } = render(<Code code={code} />)
    const pre = container.querySelector("pre")!
    const selection = document.getSelection()!
    const line = (index: number) => rows().find((row) => row.dataset.index === String(index))!
    act(() => {
      selection.setBaseAndExtent(line(2).firstChild!, 6, line(2).firstChild!, 6)
      document.dispatchEvent(new Event("selectionchange"))
    })
    const start = line(2)
    scroll(LINE * 4_000)
    expect(line(2)).toBe(start)
    act(() => {
      selection.extend(line(4_000).firstChild!, 5)
      document.dispatchEvent(new Event("selectionchange"))
    })
    const copied = () => {
      const setData = vi.fn()
      fireEvent.copy(pre, { clipboardData: { setData } })
      return setData.mock.calls[0]?.[1] as string
    }
    expect(copied()).toBe(code.slice(code.indexOf("v2 ="), code.indexOf("v4000 =") - 1))

    fireEvent.keyDown(pre, { key: "a", ctrlKey: true })
    scroll(0)
    expect(copied()).toBe(code)
    // A selection of its own ends it.
    fireEvent.pointerDown(pre)
    act(() => selection.setBaseAndExtent(line(0).firstChild!, 0, line(0).firstChild!, 5))
    expect(copied()).toBe("const")
  })

  it("is a named region that Tab reaches, without axe violations", async () => {
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(10_000)
    const { container, rerender } = render(<Code code={numbered(1_000)} language="ts" />)
    expect(screen.getByRole("region", { name: "TypeScript code" })).toHaveAttribute("tabindex", "0")
    rerender(<Code code={numbered(1_000)} language="ts" title="a.ts" />)
    expect(screen.getByRole("region", { name: "a.ts" })).toBeInTheDocument()
    rerender(<Code code={numbered(1_000)} title="a.ts" label="Source" />)
    expect(screen.getByRole("region", { name: "Source" })).toBeInTheDocument()
    await expectNoAxeViolations(container)
  })
})
