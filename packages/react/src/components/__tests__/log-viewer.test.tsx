import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import * as React from "react"

import {
  LogViewer,
  LogViewerContent,
  LogViewerProblems,
  LogViewerToolbar,
  type LogViewerHandle,
} from "@ctrl-k/lapis-react/components/log-viewer"
import { createLogStore, type LogStore } from "@ctrl-k/lapis-react/lib/log-store"
import { logViewerIdle } from "@ctrl-k/lapis-react/lib/log-viewer-testing"
import { expectNoAxeViolations } from "./axe"

const ADVANCE = 10
const GRID_WIDTH = 1000

// jsdom has no canvas and no layout: a fixed advance width and grid width.
const fakeContext = {
  font: "",
  fillStyle: "",
  globalAlpha: 1,
  measureText: (s: string) => ({ width: s.length * ADVANCE }),
  clearRect: () => {},
  fillRect: () => {},
}
// Parts of the viewer load on first use. Load them up front, so that a test
// waiting for one waits for a render and not for Vite to transform the module,
// which takes over a second on a busy machine.
beforeAll(async () => {
  await Promise.all([
    import("@ctrl-k/lapis-react/lib/log-json"),
    import("@ctrl-k/lapis-react/lib/log-viewer-menu"),
    import("@ctrl-k/lapis-react/lib/log-viewer-problems"),
    import("@ctrl-k/lapis-react/lib/log-viewer-shortcuts"),
    import("@ctrl-k/lapis-react/lib/log-wrap-word"),
  ])
})

const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth")
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return (this as HTMLElement).dataset?.slot === "log-viewer-grid" ? GRID_WIDTH : 0
    },
  })
})
afterAll(() => {
  if (widthDescriptor) Object.defineProperty(HTMLElement.prototype, "clientWidth", widthDescriptor)
})
beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => fakeContext as unknown as CanvasRenderingContext2D,
  )
})

const stores: LogStore[] = []
afterEach(() => {
  vi.restoreAllMocks()
  for (const s of stores.splice(0)) s.destroy()
})

async function storeWith(text: string, options: Parameters<typeof createLogStore>[0] = {}) {
  const store = createLogStore(options)
  stores.push(store)
  store.append(text)
  store.end()
  await logViewerIdle(store)
  return store
}

const grid = () => screen.getByRole("grid")
const rows = () => within(grid()).queryAllByRole("row").filter((r) => r.hasAttribute("data-line"))
const row = (n: number) => grid().querySelector<HTMLElement>(`[data-line="${n}"]`)
const status = () => document.querySelector('[data-slot="log-viewer-announcer"]')!
const alert = () => document.querySelector('[data-slot="log-viewer-alert"]')!
const rowHeight = (n: number) => row(n)?.style.getPropertyValue("--log-h")

const BUILD = [
  "INFO starting build", // 1
  "DEBUG resolving deps", // 2
  "WARN deprecated api", // 3
  "FAIL src/a.test.ts", // 4  test-failed
  "INFO compiling", // 5
  "ERROR something broke", // 6  error
  "FAIL src/b.test.ts", // 7  test-failed
  "INFO done", // 8
].join("\n")

describe("LogViewer: rendering", () => {
  it("renders lines from text", async () => {
    render(<LogViewer text={"alpha\nbeta\ngamma"} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    expect(row(1)).toHaveTextContent("alpha")
    expect(row(3)).toHaveTextContent("gamma")
    expect(row(2)?.querySelector('[data-slot="log-viewer-text"]')?.textContent).toBe("beta")
  })

  it("renders lines from a lines array, and the first rows before the engine starts", async () => {
    const { container } = render(<LogViewer lines={["one", "two"]} />)
    // The first render (and SSR) shows rows straight from the text.
    expect(container.querySelectorAll("[data-line]")).toHaveLength(2)
    await waitFor(() => expect(rows()).toHaveLength(2))
    expect(row(2)).toHaveTextContent("two")
  })

  it("has grid semantics", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} label="Build log" />)
    const g = await screen.findByRole("grid", { name: "Build log" })
    expect(g).toHaveAttribute("aria-rowcount", "8")
    expect(g).toHaveAttribute("tabindex", "0")
    await waitFor(() => expect(rows()).toHaveLength(8))
    const r6 = row(6)!
    expect(r6).toHaveAttribute("aria-rowindex", "6")
    expect(r6).toHaveAttribute("data-level", "error")
    expect(r6).toHaveAttribute("data-marker", "error")
    expect(within(r6).getAllByRole("gridcell")).toHaveLength(1)
    expect(row(4)).toHaveAttribute("data-marker", "test-failed")
    // The level is spoken as a word, once, with no empty parts.
    const name = (n: number) => row(n)!.querySelector('[data-slot="log-viewer-gutter"] .sr-only')?.textContent
    expect(name(6)).toBe("Line 6, error: ")
    expect(name(3)).toBe("Line 3, warning: ")
    expect(name(1)).toBe("Line 1, info: ")
    expect(name(4)).toMatch(/^Line 4(, [a-z]+)?, test failed: $/)
    // The visible number is not read twice.
    expect(within(r6).getByRole("gridcell")).toHaveAccessibleName(/^Line 6, error: ?ERROR something broke$/)
  })

  it("renders ANSI colour and tone runs, without escapes", async () => {
    const store = await storeWith("\x1b[31mred\x1b[0m plain deploy-7f3a")
    render(<LogViewer store={store} defaultFollow={false} highlights={[{ match: "deploy-7f3a", tone: 2 }]} />)
    await waitFor(() => expect(rows()).toHaveLength(1))
    const text = row(1)!.querySelector('[data-slot="log-viewer-text"]')!
    expect(text.textContent).toBe("red plain deploy-7f3a")
    expect(text.querySelector(".text-log-ansi-red")).toHaveTextContent("red")
    const tone = text.querySelector('[data-tone="2"]')
    expect(tone).toHaveTextContent("deploy-7f3a")
    expect(tone).toHaveClass("text-log-tone")
  })

  it("truncates long lines in wrap off and expands them", async () => {
    const long = "x".repeat(50)
    const store = await storeWith(`short\n${long}`)
    render(<LogViewer store={store} defaultFollow={false} maxRenderedLineLength={20} />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    const text = () => row(2)!.querySelector('[data-slot="log-viewer-text"]')!
    expect(text().firstChild?.textContent).toBe("x".repeat(20))
    const chip = within(row(2)!).getByRole("button", { name: /more/ })
    fireEvent.click(chip)
    await waitFor(() => expect(within(row(2)!).queryByRole("button")).toBeNull())
    expect(text().textContent).toBe(long)
  })

  it("marks active and selected rows with bars inside the gutter, together", async () => {
    const store = await storeWith("a\nERROR b\nc")
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    const bars = (n: number) =>
      ["active", "selection"].filter((k) => row(n)!.querySelector(`[data-slot="log-viewer-gutter"] [data-slot="log-viewer-${k}-bar"]`))
    fireEvent.keyDown(grid(), { key: "ArrowDown" })
    await waitFor(() => expect(bars(1)).toEqual(["active"]))
    fireEvent.keyDown(grid(), { key: "ArrowDown", shiftKey: true })
    await waitFor(() => expect(bars(2)).toEqual(["active", "selection"]))
    expect(bars(1)).toEqual(["selection"])
    expect(bars(3)).toEqual([])
    // The active row keeps the selection tint; tints never stack.
    expect(row(2)!.className).toContain("bg-primary/6")
    expect(row(2)!.className).not.toMatch(/bg-foreground|bg-destructive/)
  })

  it("puts a distinct icon on each problem kind", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const icon = (n: number) => row(n)!.querySelector('[data-slot="log-viewer-gutter"] svg')?.getAttribute("class")
    expect(icon(4)).toContain("lucide-flask-conical-off")
    expect(icon(6)).toContain("lucide-circle-x")
    expect(icon(3)).toContain("lucide-triangle-alert")
    expect(icon(1)).toBeUndefined()
  })

  it("puts the level's icon on error and warning rows without a marker", async () => {
    const store = await storeWith("E one\nW two\nI three\nF four")
    const levels = { E: "error", W: "warn", I: "info", F: "fatal" } as const
    render(
      <LogViewer
        store={store}
        defaultFollow={false}
        parseLine={(text) => ({ level: levels[text[0] as keyof typeof levels], message: text.slice(2) })}
      />,
    )
    await waitFor(() => expect(rows()).toHaveLength(4))
    const icon = (n: number) => row(n)!.querySelector('[data-slot="log-viewer-gutter"] svg')?.getAttribute("class")
    expect(row(1)).not.toHaveAttribute("data-marker")
    expect(icon(1)).toContain("lucide-circle-x")
    expect(icon(2)).toContain("lucide-triangle-alert")
    expect(icon(3)).toBeUndefined()
    expect(icon(4)).toContain("lucide-circle-x")
  })

  it("leaves continuation lines under their entry's icon", async () => {
    const store = await storeWith("ERROR boom\n    at run (a.ts:1)\nINFO ok")
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    expect(row(2)).toHaveAttribute("data-level", "error")
    expect(row(1)!.querySelector("svg")).not.toBeNull()
    expect(row(2)!.querySelector("svg")).toBeNull()
  })
})

describe("LogViewer: keyboard", () => {
  it("moves the active line and tracks it with aria-activedescendant", async () => {
    const store = await storeWith(BUILD)
    const onActive = vi.fn()
    render(<LogViewer store={store} defaultFollow={false} onActiveLineChange={onActive} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const g = grid()
    g.focus()
    fireEvent.keyDown(g, { key: "ArrowDown" })
    await waitFor(() => expect(row(1)).toHaveAttribute("data-active", "true"))
    expect(g.getAttribute("aria-activedescendant")).toBe(row(1)!.id)
    fireEvent.keyDown(g, { key: "j" })
    fireEvent.keyDown(g, { key: "j" })
    await waitFor(() => expect(row(3)).toHaveAttribute("data-active", "true"))
    expect(onActive).toHaveBeenLastCalledWith(3)
    fireEvent.keyDown(g, { key: "k" })
    await waitFor(() => expect(row(2)).toHaveAttribute("data-active", "true"))
    fireEvent.keyDown(g, { key: "End" })
    await waitFor(() => expect(row(8)).toHaveAttribute("data-active", "true"))
    fireEvent.keyDown(g, { key: "g" })
    fireEvent.keyDown(g, { key: "g" })
    await waitFor(() => expect(row(1)).toHaveAttribute("data-active", "true"))
  })

  it("jumps between problems and announces them", async () => {
    const store = await storeWith(BUILD)
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const g = grid()
    g.focus()
    fireEvent.keyDown(g, { key: "]" })
    await waitFor(() => expect(row(4)).toHaveAttribute("data-active", "true"))
    expect(status()).toHaveTextContent("Test failed 1 of 2, line 4")
    fireEvent.keyDown(g, { key: "]" })
    await waitFor(() => expect(row(6)).toHaveAttribute("data-active", "true"))
    expect(status()).toHaveTextContent("Error 1 of 1, line 6")
    fireEvent.keyDown(g, { key: "]" })
    await waitFor(() => expect(status()).toHaveTextContent("Test failed 2 of 2, line 7"))
    fireEvent.keyDown(g, { key: "[" })
    await waitFor(() => expect(row(6)).toHaveAttribute("data-active", "true"))
    fireEvent.keyDown(g, { key: "w" })
    // No warning after line 6.
    await waitFor(() => expect(status()).toHaveTextContent("No more problems below"))
    fireEvent.keyDown(g, { key: "W" })
    await waitFor(() => expect(row(3)).toHaveAttribute("data-active", "true"))
    let line = 0
    act(() => {
      line = ref.current!.nextProblem("test-failed")
    })
    expect(line).toBe(4)
  })

  it("ignores single-letter keys with a modifier, outside the grid, or when turned off", async () => {
    const store = await storeWith(BUILD)
    const { rerender } = render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const g = grid()
    fireEvent.keyDown(g, { key: "j", ctrlKey: true })
    fireEvent.keyDown(g, { key: "j", altKey: true })
    expect(rows().some((r) => r.hasAttribute("data-active"))).toBe(false)
    rerender(<LogViewer store={store} defaultFollow={false} keyboardShortcuts={false} />)
    fireEvent.keyDown(grid(), { key: "j" })
    expect(rows().some((r) => r.hasAttribute("data-active"))).toBe(false)
    // Navigation keys still work.
    fireEvent.keyDown(grid(), { key: "ArrowDown" })
    await waitFor(() => expect(row(1)).toHaveAttribute("data-active", "true"))
  })

  it("supports keymap overrides", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} keymap={{ lineDown: "x", nextProblem: null }} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    fireEvent.keyDown(grid(), { key: "j" })
    fireEvent.keyDown(grid(), { key: "]" })
    expect(rows().some((r) => r.hasAttribute("data-active"))).toBe(false)
    fireEvent.keyDown(grid(), { key: "x" })
    await waitFor(() => expect(row(1)).toHaveAttribute("data-active", "true"))
  })

  it("selects lines with shift and copies them as plain text", async () => {
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    const store = await storeWith("one\n\x1b[32mtwo\x1b[0m\nthree\nfour")
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(4))
    const g = grid()
    fireEvent.keyDown(g, { key: "ArrowDown" })
    fireEvent.keyDown(g, { key: "ArrowDown", shiftKey: true })
    fireEvent.keyDown(g, { key: "ArrowDown", shiftKey: true })
    await waitFor(() => expect(row(3)).toHaveAttribute("aria-selected", "true"))
    expect(row(1)).toHaveAttribute("aria-selected", "true")
    expect(row(4)).toHaveAttribute("aria-selected", "false")
    expect(ref.current!.getSelection()).toEqual({ start: 1, end: 3 })
    fireEvent.keyDown(g, { key: "c", ctrlKey: true })
    fireEvent.keyDown(g, { key: "c", metaKey: true })
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("one\ntwo\nthree"))
    await waitFor(() => expect(status()).toHaveTextContent("Copied 3 lines"))
    // Select all.
    fireEvent.keyDown(g, { key: "a", ctrlKey: true })
    fireEvent.keyDown(g, { key: "a", metaKey: true })
    await waitFor(() => expect(ref.current!.getSelection()).toEqual({ start: 1, end: 4 }))
    // Escape clears the selection.
    fireEvent.keyDown(g, { key: "Escape" })
    await waitFor(() => expect(ref.current!.getSelection()).toBeNull())
  })

  it("opens the shortcuts dialog from the keymap", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    fireEvent.keyDown(grid(), { key: "?" })
    const dialog = await screen.findByRole("dialog", { name: "Keyboard shortcuts" })
    expect(within(dialog).getByText("Next problem")).toBeInTheDocument()
    expect(within(dialog).getAllByText("]").length).toBeGreaterThan(0)
  })

  it("returns focus to the toolbar button when the shortcuts dialog closes", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const button = screen.getByRole("button", { name: "Keyboard shortcuts" })
    button.focus()
    fireEvent.click(button)
    const dialog = await screen.findByRole("dialog", { name: "Keyboard shortcuts" })
    fireEvent.keyDown(dialog, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitFor(() => expect(button).toHaveFocus())
  })
})

describe("LogViewer: search", () => {
  const LOG = ["alpha one", "beta", "alpha two", "gamma alpha", "delta"].join("\n")

  async function openSearch() {
    fireEvent.keyDown(grid(), { key: "/" })
    return screen.findByRole("textbox", { name: "Search log" })
  }

  it("counts matches and steps through them", async () => {
    const store = await storeWith(LOG)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(5))
    const input = await openSearch()
    fireEvent.change(input, { target: { value: "alpha" } })
    const count = () => document.querySelector('[data-slot="log-viewer-search-count"]')!
    await waitFor(() => expect(count()).toHaveTextContent("1 of 3"))
    expect(input).toHaveAttribute("aria-describedby", count().id)
    // The current match is a real <mark aria-current>.
    await waitFor(() => expect(row(1)!.querySelector('mark[aria-current="true"]')).toHaveTextContent("alpha"))
    // Without the Highlight API (jsdom), other matches fall back to <mark>.
    expect(row(3)!.querySelector("mark")).toHaveTextContent("alpha")
    fireEvent.keyDown(input, { key: "Enter" })
    await waitFor(() => expect(count()).toHaveTextContent("2 of 3"))
    expect(row(3)).toHaveAttribute("data-active", "true")
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true })
    await waitFor(() => expect(count()).toHaveTextContent("1 of 3"))
    fireEvent.click(screen.getByRole("button", { name: "Previous match" }))
    await waitFor(() => expect(count()).toHaveTextContent("3 of 3"))
    await waitFor(() => expect(status()).toHaveTextContent(/Match 3 of 3/))
  })

  it("has named toggles with aria-pressed and reports an invalid regex", async () => {
    const store = await storeWith(LOG)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(5))
    const input = await openSearch()
    const regex = screen.getByRole("button", { name: "Regular expression" })
    expect(regex).toHaveAttribute("aria-pressed", "false")
    expect(screen.getByRole("button", { name: "Match case" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Whole word" })).toBeInTheDocument()
    fireEvent.click(regex)
    expect(regex).toHaveAttribute("aria-pressed", "true")
    fireEvent.change(input, { target: { value: "(" } })
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"))
    const error = document.querySelector('[data-slot="log-viewer-search-error"]')!
    expect(error.textContent).not.toBe("")
    expect(input.getAttribute("aria-describedby")).toContain(error.id)
  })

  it("filters to matching lines with context", async () => {
    const store = await storeWith(LOG)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(5))
    const input = await openSearch()
    fireEvent.change(input, { target: { value: "beta" } })
    await waitFor(() => expect(document.querySelector('[data-slot="log-viewer-search-count"]')).toHaveTextContent("1 of 1"))
    fireEvent.click(screen.getByRole("button", { name: "Show only matching lines" }))
    await waitFor(() => expect(grid()).toHaveAttribute("aria-rowcount", "1"))
    fireEvent.click(screen.getByRole("button", { name: "More context lines" }))
    await waitFor(() => expect(grid()).toHaveAttribute("aria-rowcount", "3"))
    // Escape closes search, clears the filter and returns focus to the grid.
    fireEvent.keyDown(input, { key: "Escape" })
    await waitFor(() => expect(grid()).toHaveAttribute("aria-rowcount", "5"))
    expect(screen.queryByRole("search")).toBeNull()
    expect(document.activeElement).toBe(grid())
  })

  it("announces what the matching-lines filter and its context leave", async () => {
    const store = await storeWith("aa\nbb\ncc\nbb\nee")
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(5))
    act(() => ref.current!.search("bb"))
    await waitFor(() => expect(status()).toHaveTextContent("2 matches"))
    fireEvent.click(await screen.findByRole("button", { name: "Show only matching lines" }))
    await waitFor(() => expect(status()).toHaveTextContent(/^2 lines shown, 0 context lines$/))
    fireEvent.click(screen.getByRole("button", { name: "More context lines" }))
    await waitFor(() => expect(status()).toHaveTextContent(/^5 lines shown, 1 context line$/))
    // Nothing matches a new query: its own announcement says so.
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "zz" } })
    await waitFor(() => expect(status()).toHaveTextContent("No matches"))
    fireEvent.click(screen.getByRole("button", { name: "Fewer context lines" }))
    await waitFor(() => expect(status()).toHaveTextContent("No lines match the filter"))
  })

  it("opens with Ctrl/⌘F inside the viewer, and lets ⌘F in the input fall through", async () => {
    const store = await storeWith(LOG)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(5))
    const isMac = /mac/i.test(navigator.platform)
    const mod = isMac ? { metaKey: true } : { ctrlKey: true }
    const first = fireEvent.keyDown(grid(), { key: "f", ...mod })
    expect(first).toBe(false) // default prevented
    const input = await screen.findByRole("textbox", { name: "Search log" })
    const again = fireEvent.keyDown(input, { key: "f", ...mod })
    expect(again).toBe(true) // the browser's find
  })

  it("searches through the handle", async () => {
    const store = await storeWith(LOG)
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(5))
    act(() => ref.current!.search("gamma"))
    await waitFor(() => expect(row(4)).toHaveAttribute("data-active", "true"))
  })
})

describe("LogViewer: level filter and problems", () => {
  it("filters by level with counts", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const group = screen.getByRole("group", { name: "Show levels" })
    const errors = within(group).getByRole("button", { name: /Errors/ })
    expect(errors).toHaveTextContent("3")
    expect(errors).toHaveAttribute("aria-pressed", "true")
    fireEvent.click(within(group).getByRole("button", { name: /Info/ }))
    fireEvent.click(within(group).getByRole("button", { name: /Debug/ }))
    // FAIL lines have no sniffed level, so they count as info: errors + warnings remain.
    await waitFor(() => expect(grid()).toHaveAttribute("aria-rowcount", "2"))
    expect(row(3)).not.toBeNull()
    expect(row(6)).not.toBeNull()
  })

  it("announces the lines a level filter leaves, once, and not for lines that stream in", async () => {
    const store = createLogStore()
    stores.push(store)
    store.append(`${BUILD}\n`)
    await logViewerIdle(store)
    render(<LogViewer store={store} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    expect(status()).toHaveTextContent("")
    fireEvent.click(screen.getByRole("button", { name: /^Debug/ }))
    await waitFor(() => expect(status()).toHaveTextContent(/^7 lines shown$/))
    act(() => store.append("INFO more\n"))
    await logViewerIdle(store)
    await waitFor(() => expect(grid()).toHaveAttribute("aria-rowcount", "8"))
    expect(status()).toHaveTextContent(/^7 lines shown$/)
    fireEvent.click(screen.getByRole("button", { name: /^Debug/ }))
    await waitFor(() => expect(status()).toHaveTextContent(/^9 lines shown$/))
  })

  it("announces an empty filter result, and takes a translated message", async () => {
    const store = await storeWith("INFO a\nINFO b")
    const { rerender } = render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    fireEvent.click(screen.getByRole("button", { name: /^Info/ }))
    await waitFor(() => expect(status()).toHaveTextContent("No lines match the filter"))
    rerender(<LogViewer store={store} defaultFollow={false} filterStatusLabel={(n) => `${n} Zeilen`} />)
    fireEvent.click(screen.getByRole("button", { name: /^Info/ }))
    await waitFor(() => expect(status()).toHaveTextContent(/^2 Zeilen$/))
  })

  it("lists problems in a popover and jumps to one", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    fireEvent.click(screen.getByRole("button", { name: "4 problems" }))
    const list = await screen.findByRole("listbox", { name: "Problems" })
    const options = within(list).getAllByRole("option")
    expect(options.map((o) => o.getAttribute("data-line"))).toEqual(["4", "7", "6", "3"])
    expect(options[0]).toHaveAccessibleName("Test failed, line 4: FAIL src/a.test.ts")
    expect(options[3]).toHaveAccessibleName("Warning, line 3: WARN deprecated api")
    fireEvent.click(options[1])
    await waitFor(() => expect(row(7)).toHaveAttribute("data-active", "true"))
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull())
  })

  it("loads the problems popover lazily and returns focus to the trigger on Escape", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const trigger = screen.getByRole("button", { name: "4 problems" })
    expect(trigger).toHaveAttribute("aria-expanded", "false")
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog")
    trigger.focus()
    fireEvent.click(trigger)
    const list = await screen.findByRole("listbox", { name: "Problems" })
    expect(trigger).toHaveAttribute("aria-expanded", "true")
    await waitFor(() => expect(list).toHaveFocus())
    await expectNoAxeViolations(list.closest("[data-slot=popover-content]")!)
    await expectNoAxeViolations(trigger.closest("[data-slot=log-viewer]")!)
    fireEvent.keyDown(list, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull())
    expect(trigger).toHaveAttribute("aria-expanded", "false")
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("steps problems with toolbar buttons", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    fireEvent.click(screen.getByRole("button", { name: /Next problem/ }))
    await waitFor(() => expect(row(4)).toHaveAttribute("data-active", "true"))
  })
})

describe("LogViewer: narrow toolbar menu", () => {
  // jsdom has no container queries, so the More button and the buttons it
  // stands in for are all present here; the e2e test checks which show.
  const more = () => screen.getByRole("button", { name: /^More log tools/ })
  const viewer = () => document.querySelector('[data-slot="log-viewer"]')!

  async function openMenu(viaKeyboard = false) {
    const button = more()
    button.focus()
    fireEvent.click(button, { detail: viaKeyboard ? 0 : 1 })
    return screen.findByRole("menu", { name: "More log tools" })
  }

  it("makes the default toolbar a size container with a More button", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const toolbar = document.querySelector('[data-slot="log-viewer-toolbar"]')!
    expect(toolbar.className).toContain("@container/log-toolbar")
    expect(more()).toHaveAttribute("aria-haspopup", "menu")
    expect(more()).toHaveAttribute("aria-expanded", "false")
    expect(more().className).toContain("hidden")
    // The level filter and view toggles hide in the narrow container; problems, search and copy stay.
    const NARROW_HIDDEN = "@max-[40rem]/log-toolbar:hidden"
    expect(screen.getByRole("group", { name: "Show levels" })).toHaveClass(NARROW_HIDDEN)
    for (const name of [/^Wrap lines/, "Compact rows", "Follow new lines", "Keyboard shortcuts"])
      expect(screen.getByRole("button", { name })).toHaveClass(NARROW_HIDDEN)
    for (const name of ["Search log", "Copy selected lines", /Next problem/, /Previous problem/, /^\d+ problems$/])
      expect(screen.getByRole("button", { name })).not.toHaveClass(NARROW_HIDDEN)
  })

  it("leaves composed toolbars alone", async () => {
    const store = await storeWith(BUILD)
    render(
      <LogViewer store={store} defaultFollow={false}>
        <LogViewerToolbar>
          <LogViewerProblems />
        </LogViewerToolbar>
        <LogViewerContent />
      </LogViewer>,
    )
    await waitFor(() => expect(rows()).toHaveLength(8))
    const toolbar = document.querySelector('[data-slot="log-viewer-toolbar"]')!
    expect(toolbar.className).not.toContain("@container")
    expect(screen.queryByRole("button", { name: /^More log tools/ })).toBeNull()
  })

  it("filters levels from the menu, keeping at least one on, and flags the button", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const menu = await openMenu()
    expect(more()).toHaveAttribute("aria-expanded", "true")
    const errors = within(menu).getByRole("menuitemcheckbox", { name: /Errors/ })
    expect(errors).toHaveTextContent("3")
    expect(within(menu).getByRole("menuitemcheckbox", { name: /Warnings/ })).toHaveTextContent("1")
    await expectNoAxeViolations(menu)
    fireEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Info" }))
    fireEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Debug" }))
    await waitFor(() => expect(grid()).toHaveAttribute("aria-rowcount", "2"))
    // Checkbox items keep the menu open.
    expect(screen.getByRole("menu")).toBeInTheDocument()
    expect(within(menu).getByRole("menuitemcheckbox", { name: "Info" })).toHaveAttribute("aria-checked", "false")
    expect(more()).toHaveAccessibleName("More log tools, levels filtered")
    expect(more().querySelector('[data-slot="log-viewer-more-indicator"]')).not.toBeNull()
    // The toolbar filter shows the same state.
    const group = document.querySelector<HTMLElement>('[data-slot="log-viewer-level-filter"]')!
    expect(within(group).getByRole("button", { name: /Info/ })).toHaveAttribute("aria-pressed", "false")
    // Turning off the last levels shows them all again.
    fireEvent.click(within(menu).getByRole("menuitemcheckbox", { name: /Errors/ }))
    fireEvent.click(within(menu).getByRole("menuitemcheckbox", { name: /Warnings/ }))
    await waitFor(() => expect(grid()).toHaveAttribute("aria-rowcount", "8"))
    expect(more()).toHaveAccessibleName("More log tools")
    expect(more().querySelector('[data-slot="log-viewer-more-indicator"]')).toBeNull()
  })

  it("sets wrap, density and follow from the menu", async () => {
    const store = await storeWith(BUILD)
    const onWrap = vi.fn()
    const onFollow = vi.fn()
    render(<LogViewer store={store} defaultFollow={false} onWrapChange={onWrap} onFollowChange={onFollow} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const menu = await openMenu()
    expect(within(menu).getByRole("menuitemradio", { name: "Off" })).toHaveAttribute("aria-checked", "true")
    fireEvent.click(within(menu).getByRole("menuitemradio", { name: "Word" }))
    expect(onWrap).toHaveBeenLastCalledWith("word")
    await waitFor(() => expect(viewer()).toHaveAttribute("data-wrap", "word"))
    fireEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Compact rows" }))
    await waitFor(() => expect(viewer()).toHaveAttribute("data-layout", "compact"))
    fireEvent.click(within(menu).getByRole("menuitemcheckbox", { name: "Follow new lines" }))
    expect(onFollow).toHaveBeenLastCalledWith(true)
    expect(within(menu).getByRole("menuitemcheckbox", { name: "Follow new lines" })).toHaveAttribute("aria-checked", "true")
  })

  it("carries Copy on coarse pointers, where the toolbar hides it", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} defaultActiveLine={2} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    expect(screen.getByRole("button", { name: "Copy selected lines" }).className).toContain("pointer-coarse:@max-[40rem]/log-toolbar:hidden")
    let menu = await openMenu()
    expect(within(menu).queryByRole("menuitem", { name: "Copy selected lines" })).toBeNull()
    fireEvent.keyDown(menu, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } })
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(pointer: coarse)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    try {
      menu = await openMenu()
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Copy selected lines" }))
      await waitFor(() => expect(writeText).toHaveBeenCalledWith("DEBUG resolving deps"))
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it("opens from the keyboard on the first item and returns focus on Escape", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const menu = await openMenu(true)
    const first = within(menu).getByRole("menuitemcheckbox", { name: /Errors/ })
    await waitFor(() => expect(first).toHaveFocus())
    fireEvent.keyDown(first, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
    expect(more()).toHaveAttribute("aria-expanded", "false")
    await waitFor(() => expect(more()).toHaveFocus())
    // ArrowDown on the button opens it too.
    fireEvent.keyDown(more(), { key: "ArrowDown" })
    const again = await screen.findByRole("menu", { name: "More log tools" })
    await waitFor(() => expect(within(again).getByRole("menuitemcheckbox", { name: /Errors/ })).toHaveFocus())
  })

  it("returns focus to the More button when the shortcuts dialog opened from it closes", async () => {
    const store = await storeWith(BUILD)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    const menu = await openMenu(true)
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Keyboard shortcuts" }))
    const dialog = await screen.findByRole("dialog", { name: "Keyboard shortcuts" })
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
    fireEvent.keyDown(dialog, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitFor(() => expect(more()).toHaveFocus())
  })
})

describe("LogViewer: follow", () => {
  it("follows a store, pauses on scroll up and shows a new-lines pill", async () => {
    const store = createLogStore()
    stores.push(store)
    store.append("a\nb\nc\n")
    await logViewerIdle(store)
    const onFollow = vi.fn()
    render(<LogViewer store={store} onFollowChange={onFollow} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    expect(screen.getByRole("button", { name: "Follow new lines" })).toHaveAttribute("aria-pressed", "true")
    fireEvent.wheel(grid(), { deltaY: -100 })
    expect(onFollow).toHaveBeenLastCalledWith(false)
    act(() => {
      store.append("d\ne\n")
    })
    await logViewerIdle(store)
    const pill = await screen.findByRole("button", { name: "2 new lines" })
    await waitFor(() => expect(status()).toHaveTextContent("2 new lines"))
    fireEvent.click(pill)
    expect(onFollow).toHaveBeenLastCalledWith(true)
    await waitFor(() => expect(screen.queryByRole("button", { name: /^\d+ new lines?$/ })).toBeNull())
  })

  it("announces when a key pauses or resumes follow on a live log", async () => {
    const store = createLogStore()
    stores.push(store)
    store.append("a\nb\nc\n")
    await logViewerIdle(store)
    render(<LogViewer store={store} defaultActiveLine={3} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    fireEvent.keyDown(grid(), { key: "ArrowUp" })
    await waitFor(() => expect(status()).toHaveTextContent(/^Follow paused$/))
    fireEvent.keyDown(grid(), { key: "End" })
    await waitFor(() => expect(status()).toHaveTextContent(/^Following new lines$/))
  })

  it("shows the follow state only while lines can still arrive", async () => {
    const footer = () => document.querySelector('[data-slot="log-viewer-status"]')!
    const { unmount } = render(<LogViewer text={"a\nb"} />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    await waitFor(() => expect(footer()).toHaveTextContent("2 lines"))
    expect(footer()).not.toHaveTextContent(/Paused|Following/)
    unmount()

    const store = createLogStore()
    stores.push(store)
    store.append("a\nb\n")
    await logViewerIdle(store)
    render(<LogViewer store={store} />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    expect(footer()).toHaveTextContent("Following")
    fireEvent.wheel(grid(), { deltaY: -100 })
    await waitFor(() => expect(footer()).toHaveTextContent("Paused"))
    act(() => store.end())
    await logViewerIdle(store)
    await waitFor(() => expect(footer()).not.toHaveTextContent(/Paused|Following/))
    // Appending again makes it live.
    act(() => store.append("c\n"))
    await logViewerIdle(store)
    await waitFor(() => expect(footer()).toHaveTextContent("Paused"))
  })

  it("is controlled with follow", async () => {
    const store = await storeWith("a\nb")
    const onFollow = vi.fn()
    render(<LogViewer store={store} follow={false} onFollowChange={onFollow} />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    fireEvent.keyDown(grid(), { key: "f" })
    expect(onFollow).toHaveBeenCalledWith(true)
    expect(screen.getByRole("button", { name: "Follow new lines" })).toHaveAttribute("aria-pressed", "false")
  })
})

describe("LogViewer: wrapping", () => {
  // Grid 1000px, gutter ceil(3+3+14+4+3·10+8) = 62px, 8px right margin:
  // text 930px → 93 columns per row. Row height follows the font size
  // (22px at 12px inline, 20px compact); jsdom reports its own font size.
  const LONG = "a".repeat(200)
  const base = () => parseInt(rowHeight(1) ?? "0", 10)
  const rowsOf = (n: number) => `${n * base()}px`

  it("wrap off: one row per line", async () => {
    const store = await storeWith(`short\n${LONG}`)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    expect(base()).toBeGreaterThan(0)
    expect(rowHeight(2)).toBe(rowsOf(1))
  })

  it("char wrap: rows from column arithmetic", async () => {
    const store = await storeWith(`short\n${LONG}\n${"b".repeat(93)}\n${"c".repeat(94)}`)
    render(<LogViewer store={store} defaultFollow={false} defaultWrap="char" />)
    await waitFor(() => expect(rows()).toHaveLength(4))
    expect(rowHeight(2)).toBe(rowsOf(3))
    expect(rowHeight(3)).toBe(rowsOf(1))
    expect(rowHeight(4)).toBe(rowsOf(2))
    const text = row(2)!.querySelector<HTMLElement>('[data-slot="log-viewer-text"]')!
    expect(text.style.getPropertyValue("--log-text-w")).toBe("930px")
  })

  it("char wrap: wide characters count two columns", async () => {
    // 60 CJK characters = 120 columns → 2 rows; the index counts 60.
    const store = await storeWith(`x\n${"漢".repeat(60)}`)
    render(<LogViewer store={store} defaultFollow={false} defaultWrap="char" />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    await waitFor(() => expect(rowHeight(2)).toBe(rowsOf(2)))
  })

  it("compact layout uses 20px rows", async () => {
    const store = await storeWith(`x\n${LONG}`)
    const { unmount } = render(<LogViewer store={store} defaultFollow={false} defaultWrap="char" />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    const inline = base()
    unmount()
    render(<LogViewer store={store} defaultFollow={false} defaultWrap="char" defaultLayout="compact" />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    // 20/22 of the inline height (12px font: 20px and 22px).
    expect(Math.abs(base() - (inline * 20) / 22)).toBeLessThanOrEqual(1)
    expect(rowHeight(2)).toBe(rowsOf(3))
  })

  it("word wrap: exact rows from Pretext near the viewport", async () => {
    // Four 50-letter words: 203 columns, so 3 rows by character, but only
    // one word fits per 93-column row, so 4 rows by word. Pretext runs for
    // real here, over the fake canvas (10px per character).
    const words = ["a", "b", "c", "d"].map((c) => c.repeat(50)).join(" ")
    const store = await storeWith(`short\n${words}`)
    render(<LogViewer store={store} defaultFollow={false} defaultWrap="word" />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    await waitFor(() => expect(rowHeight(2)).toBe(rowsOf(4)))
  })

  it("cycles wrap with z, uncontrolled and controlled", async () => {
    const store = await storeWith(`x\n${LONG}`)
    const onWrap = vi.fn()
    const { rerender } = render(<LogViewer store={store} defaultFollow={false} onWrapChange={onWrap} />)
    await waitFor(() => expect(rows()).toHaveLength(2))
    fireEvent.keyDown(grid(), { key: "z" })
    expect(onWrap).toHaveBeenLastCalledWith("char")
    await waitFor(() => expect(rowHeight(2)).toBe(rowsOf(3)))
    rerender(<LogViewer store={store} defaultFollow={false} wrap="off" onWrapChange={onWrap} />)
    await waitFor(() => expect(rowHeight(2)).toBe(rowsOf(1)))
    fireEvent.keyDown(grid(), { key: "z" })
    expect(onWrap).toHaveBeenLastCalledWith("char")
    expect(rowHeight(2)).toBe(rowsOf(1))
  })
})

describe("LogViewer: JSON grid", () => {
  const JSONL = [
    JSON.stringify({ ts: 1700000000000, level: "info", req: { method: "GET", path: "/a" }, msg: "ok", items: [{ sku: "x1" }] }),
    "not json at all",
    JSON.stringify({ ts: 1700000001000, level: "error", req: { method: "POST", path: "/b" }, msg: "failed" }),
  ].join("\n")
  const columns = [
    { path: "level", header: "Level", width: "7ch" },
    { path: "req.method", header: "Method", width: "7ch" },
    { path: "items[0].sku", header: "SKU", width: "6ch" },
    { path: "msg", header: "Message" },
  ]

  it("renders headers, cells and dotted paths; invalid lines span all columns", async () => {
    const store = await storeWith(JSONL)
    render(<LogViewer store={store} defaultFollow={false} format="jsonl" columns={columns} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    // The JSON parsers load on demand; the grid appears once they have.
    const headers = await screen.findAllByRole("columnheader")
    expect(headers.map((h) => h.textContent)).toEqual(["Line", "Level", "Method", "SKU", "Message"])
    expect(grid()).toHaveAttribute("aria-rowcount", "4")
    expect(grid()).toHaveAttribute("aria-colcount", "5")
    expect(row(1)).toHaveAttribute("aria-rowindex", "2")
    const cells = within(row(1)!).getAllByRole("gridcell")
    expect(cells.map((c) => c.textContent?.trim()).slice(1)).toEqual(["info", "GET", "x1", "ok"])
    const invalid = within(row(2)!).getAllByRole("gridcell")
    expect(invalid).toHaveLength(1)
    expect(invalid[0]).toHaveAttribute("aria-colspan", "5")
    expect(invalid[0]).toHaveTextContent("not json at all")
    // Fixed widths: 7ch at 10px.
    expect(cells[1]!.style.getPropertyValue("--log-col-w")).toBe("70px")
    // A 2ch gap after every column but the last, taken out of the fill width.
    expect(grid().style.getPropertyValue("--log-col-gap")).toBe("20px")
    expect(cells[1]!.className).toContain("mr-(--log-col-gap)")
    expect(cells[cells.length - 1]!.className).not.toContain("mr-(--log-col-gap)")
    const widths = cells.slice(1).map((c) => parseFloat(c.style.getPropertyValue("--log-col-w")))
    const gutter = parseFloat(grid().style.getPropertyValue("--log-gutter-w"))
    expect(widths.reduce((a, b) => a + b, 0) + 20 * (widths.length - 1)).toBe(GRID_WIDTH - gutter - 8)
  })

  it("moves between cells with ←/→ only in grid mode", async () => {
    const store = await storeWith(JSONL)
    render(<LogViewer store={store} defaultFollow={false} format="jsonl" columns={columns} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    await screen.findAllByRole("columnheader")
    const g = grid()
    fireEvent.keyDown(g, { key: "ArrowDown" })
    fireEvent.keyDown(g, { key: "ArrowRight" })
    fireEvent.keyDown(g, { key: "ArrowRight" })
    await waitFor(() => expect(g.getAttribute("aria-activedescendant")).toBe(`${row(1)!.id}-c2`))
    expect(document.getElementById(g.getAttribute("aria-activedescendant")!)).toHaveTextContent("GET")
    // The next line isn't JSON, so it has no cells: the row is active instead.
    fireEvent.keyDown(g, { key: "ArrowDown" })
    await waitFor(() => expect(g.getAttribute("aria-activedescendant")).toBe(row(2)!.id))
  })

  it("shows structured lines as message plus fields without columns", async () => {
    const store = await storeWith(JSONL)
    render(<LogViewer store={store} defaultFollow={false} format="jsonl" />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    await waitFor(() =>
      expect(row(3)!.querySelector('[data-slot="log-viewer-text"]')!.textContent).toMatch(/^failed req=/),
    )
  })
})

describe("LogViewer: composition and props", () => {
  it("composes parts and controls layout", async () => {
    const store = await storeWith("a\nb")
    const onLayout = vi.fn()
    render(
      <LogViewer store={store} defaultFollow={false} layout="compact" onLayoutChange={onLayout}>
        <LogViewerContent />
      </LogViewer>,
    )
    await waitFor(() => expect(rows()).toHaveLength(2))
    expect(document.querySelector('[data-slot="log-viewer"]')).toHaveAttribute("data-layout", "compact")
    fireEvent.keyDown(grid(), { key: "c" })
    expect(onLayout).toHaveBeenCalledWith("inline")
    expect(document.querySelector('[data-slot="log-viewer"]')).toHaveAttribute("data-layout", "compact")
    expect(document.querySelector('[data-slot="log-viewer-toolbar"]')).toBeNull()
  })

  it("controls the active line (1-based)", async () => {
    const store = await storeWith(BUILD)
    const { rerender } = render(<LogViewer store={store} defaultFollow={false} activeLine={5} />)
    await waitFor(() => expect(row(5)).toHaveAttribute("data-active", "true"))
    rerender(<LogViewer store={store} defaultFollow={false} activeLine={2} />)
    await waitFor(() => expect(row(2)).toHaveAttribute("data-active", "true"))
  })

  it("renders lineActions for the active row and renderGutter cells", async () => {
    const store = await storeWith("a\nb")
    render(
      <LogViewer
        store={store}
        defaultFollow={false}
        defaultActiveLine={2}
        lineActions={(line) => <button type="button">Open {line}</button>}
        renderGutter={(line) => <span data-testid={`g${line}`}>•</span>}
        gutterWidth={16}
      />,
    )
    await waitFor(() => expect(rows()).toHaveLength(2))
    expect(screen.getByRole("button", { name: "Open 2" })).toBeInTheDocument()
    expect(screen.getByTestId("g1")).toBeInTheDocument()
  })

  it("reports errors through onError", async () => {
    const store = await storeWith("a")
    const onError = vi.fn()
    render(<LogViewer store={store} defaultFollow={false} onError={onError} />)
    act(() => store.search("(", { regex: true }))
    await logViewerIdle(store)
    await waitFor(() => expect(onError).toHaveBeenCalled())
    // Search announces an invalid regex itself, politely.
    expect(alert()).toHaveTextContent("")
  })

  it("announces a stream failure assertively", async () => {
    const store = createLogStore()
    stores.push(store)
    render(<LogViewer store={store} />)
    expect(alert()).toHaveAttribute("role", "alert")
    expect(alert()).toHaveTextContent("")
    store.load(
      (async function* () {
        yield "a\n"
        throw new Error("Connection lost")
      })(),
    )
    await waitFor(() => expect(alert()).toHaveTextContent("Connection lost"))
  })

  it("returns focus to the grid when a focused line action goes away", async () => {
    const store = await storeWith(BUILD)
    render(
      <LogViewer
        store={store}
        defaultFollow={false}
        defaultActiveLine={2}
        lineActions={(line) => <button type="button">Open {line}</button>}
      />,
    )
    await waitFor(() => expect(rows()).toHaveLength(8))
    const button = screen.getByRole("button", { name: "Open 2" })
    // The button sits in a cell of a row that carries the active row's index.
    expect(button.closest('[role="gridcell"]')!.parentElement).toHaveAttribute("aria-rowindex", "2")
    button.focus()
    // Line 2 is the only debug line: filtering it out removes the button.
    fireEvent.click(screen.getByRole("button", { name: /^Debug/ }))
    await waitFor(() => expect(screen.queryByRole("button", { name: "Open 2" })).toBeNull())
    expect(grid()).toHaveFocus()
  })
})

describe("LogViewer: accessibility", () => {
  it("has no axe violations by default", async () => {
    const store = await storeWith(BUILD)
    const { container } = render(<LogViewer store={store} defaultFollow={false} className="h-96" />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    fireEvent.keyDown(grid(), { key: "ArrowDown" })
    await expectNoAxeViolations(container)
  })

  it("has no axe violations with search open", async () => {
    const store = await storeWith(BUILD)
    const { container } = render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(8))
    fireEvent.keyDown(grid(), { key: "/" })
    const input = await screen.findByRole("textbox", { name: "Search log" })
    fireEvent.change(input, { target: { value: "FAIL" } })
    await waitFor(() => expect(document.querySelector('[data-slot="log-viewer-search-count"]')).toHaveTextContent("1 of 2"))
    await expectNoAxeViolations(container)
  })

  it("has no axe violations in grid mode", async () => {
    const store = await storeWith(
      [JSON.stringify({ level: "info", msg: "a" }), JSON.stringify({ level: "warn", msg: "b" })].join("\n"),
    )
    const { container } = render(
      <LogViewer
        store={store}
        defaultFollow={false}
        format="jsonl"
        columns={[
          { path: "level", header: "Level", width: "6ch" },
          { path: "msg", header: "Message" },
        ]}
      />,
    )
    await waitFor(() => expect(rows()).toHaveLength(2))
    await screen.findAllByRole("columnheader")
    await expectNoAxeViolations(container)
  })
})

describe("LogViewer: server rendering", () => {
  it("renders the first initialLines rows without the engine", async () => {
    const { renderToString } = await import("react-dom/server")
    const html = renderToString(<LogViewer text={"one\ntwo\nthree"} initialLines={2} />)
    expect(html).toContain('data-line="1"')
    expect(html).toContain('data-line="2"')
    expect(html).not.toContain('data-line="3"')
    expect(html).toContain('role="grid"')
  })
})

describe("LogViewer: scaled scrolling", () => {
  // jsdom has no layout: give the grid a 440px viewport and a working scrollTop.
  const tops = new WeakMap<Element, number>()
  // Keeps the main thread busy this long before the next scroll event.
  let busyMs = 0
  const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight")
  const topDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, "scrollTop")
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, "clientHeight", {
      configurable: true,
      get() {
        return (this as HTMLElement).dataset?.slot === "log-viewer-grid" ? 440 : 0
      },
    })
    Object.defineProperty(Element.prototype, "scrollTop", {
      configurable: true,
      get() {
        return tops.get(this as Element) ?? 0
      },
      set(v: number) {
        // Like a browser: clamped to the spacer, and no event without a move.
        const el = this as Element
        const spacer = el.querySelector<HTMLElement>('[data-slot="log-viewer-rows"]')
        const h = spacer ? parseFloat(spacer.style.getPropertyValue("--log-spacer-h")) : NaN
        const next = Number.isFinite(h) ? Math.min(Math.max(0, v), Math.max(0, h - 440)) : v
        if (next === (tops.get(el) ?? 0)) return
        tops.set(el, next)
        queueMicrotask(() => {
          const until = performance.now() + busyMs
          busyMs = 0
          while (performance.now() < until);
          el.dispatchEvent(new Event("scroll"))
        })
      },
    })
  })
  afterAll(() => {
    if (heightDescriptor) Object.defineProperty(HTMLElement.prototype, "clientHeight", heightDescriptor)
    if (topDescriptor) Object.defineProperty(Element.prototype, "scrollTop", topDescriptor)
  })

  it("caps the spacer and jumps to lines past the cap exactly", async () => {
    const n = 1_000_000
    const store = await storeWith("x\n".repeat(n))
    expect(store.mirror.lineCount).toBe(n)
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} />)
    const g = await screen.findByRole("grid")
    await waitFor(() => expect(g).toHaveAttribute("aria-rowcount", String(n)))
    const spacer = g.querySelector<HTMLElement>('[data-slot="log-viewer-rows"]')!
    const h = parseInt(spacer.style.getPropertyValue("--log-spacer-h"), 10)
    expect(h).toBe(15_000_000)
    act(() => ref.current!.scrollToLine(900_000))
    await waitFor(() => expect(row(900_000)).toHaveAttribute("data-active", "true"))
    // The row is placed inside the real viewport: near the real scrollTop.
    const real = g.scrollTop
    expect(real).toBeLessThan(15_000_000)
    const top = parseFloat(row(900_000)!.style.getPropertyValue("--log-top"))
    expect(top).toBeGreaterThanOrEqual(real - 1)
    expect(top).toBeLessThanOrEqual(real + 440)
  }, 30_000)

  it("scrolls from ref calls made right after whenIdle()", async () => {
    const store = createLogStore()
    stores.push(store)
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} />)
    const g = await screen.findByRole("grid")
    const lines = Array.from({ length: 800 }, (_, i) => (i === 506 ? "error: build failed here" : `ok ${i}`))
    store.append(lines.join("\n"))
    store.end()
    await store.whenIdle()
    // Before React has rendered the new count.
    expect(ref.current!.nextProblem()).toBe(507)
    await waitFor(() => expect(row(507)).toHaveAttribute("data-active", "true"))
    await waitFor(() => expect(g.scrollTop).toBeGreaterThan(0))
    const top = parseFloat(row(507)!.style.getPropertyValue("--log-top"))
    expect(top).toBeGreaterThanOrEqual(g.scrollTop)
    expect(top).toBeLessThanOrEqual(g.scrollTop + 440)

    // A later scrollToLine moves too.
    act(() => ref.current!.scrollToLine(100, "start"))
    await waitFor(() => expect(row(100)).not.toBeNull())
    const top100 = parseFloat(row(100)!.style.getPropertyValue("--log-top"))
    await waitFor(() => expect(Math.abs(g.scrollTop - top100)).toBeLessThan(60))
  })

  it("End goes to the last line of the view even before the count catches up", async () => {
    const store = createLogStore()
    stores.push(store)
    store.append("a\nb\nc\n")
    await logViewerIdle(store)
    render(<LogViewer store={store} defaultFollow={false} />)
    await waitFor(() => expect(rows()).toHaveLength(3))
    store.append(Array.from({ length: 500 }, (_, i) => `line ${i + 4}`).join("\n"))
    store.end()
    await store.whenIdle()
    // The throttled count still trails the view here.
    fireEvent.keyDown(grid(), { key: "End" })
    await waitFor(() => expect(row(503)).toHaveAttribute("data-active", "true"))
    expect(grid().getAttribute("aria-activedescendant")).toMatch(/-row-502$/)
  })

  it("lands on the last line under word wrap while heights refine", async () => {
    // Long words near the end: estimated at 3 rows by character, 4 by word,
    // so the total grows after the jump while the element sits at its bottom.
    const words = ["a", "b", "c", "d"].map((c) => c.repeat(50)).join(" ")
    const n = 1_000_000
    const store = await storeWith("x\n".repeat(n - 40) + `${words}\n`.repeat(40))
    render(<LogViewer store={store} defaultFollow={false} defaultWrap="word" />)
    const g = await screen.findByRole("grid")
    await waitFor(() => expect(g).toHaveAttribute("aria-rowcount", String(n)))
    const spacer = g.querySelector<HTMLElement>('[data-slot="log-viewer-rows"]')!
    expect(parseInt(spacer.style.getPropertyValue("--log-spacer-h"), 10)).toBe(15_000_000)
    fireEvent.keyDown(g, { key: "End" })
    await waitFor(() => expect(row(n)).toHaveAttribute("data-active", "true"))
    const base = parseFloat(row(n)!.style.getPropertyValue("--log-row-h"))
    expect(base).toBeGreaterThan(0)
    await waitFor(() => expect(rowHeight(n)).toBe(`${4 * base}px`))
    // The last row ends at the bottom of the real viewport.
    await waitFor(() => {
      const last = row(n)!
      const bottom = parseFloat(last.style.getPropertyValue("--log-top")) + parseFloat(last.style.getPropertyValue("--log-h"))
      expect(Math.abs(bottom - (g.scrollTop + 440))).toBeLessThanOrEqual(2)
    })
  }, 30_000)

  it("jumps to a far line in the middle under word wrap", async () => {
    const words = ["a", "b", "c", "d"].map((c) => c.repeat(50)).join(" ")
    const n = 1_000_000
    // Word lines around the target, so estimates there change after the jump.
    const store = await storeWith("x\n".repeat(499_800) + `${words}\n`.repeat(400) + "x\n".repeat(n - 500_200))
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} defaultWrap="word" />)
    const g = await screen.findByRole("grid")
    await waitFor(() => expect(g).toHaveAttribute("aria-rowcount", String(n)))
    act(() => ref.current!.scrollToLine(500_000))
    await waitFor(() => expect(row(500_000)).toHaveAttribute("data-active", "true"))
    await waitFor(() => {
      const top = parseFloat(row(500_000)!.style.getPropertyValue("--log-top"))
      expect(top).toBeGreaterThanOrEqual(g.scrollTop - 1)
      expect(top).toBeLessThanOrEqual(g.scrollTop + 440)
    })
  }, 30_000)

  /** A log whose word rows around line 5,000 are only estimated until after a jump there. */
  async function renderWordLog() {
    const words = ["a", "b", "c", "d"].map((c) => c.repeat(50)).join(" ")
    const store = await storeWith("x\n".repeat(4_800) + `${words}\n`.repeat(400) + "x\n".repeat(4_800))
    const ref = React.createRef<LogViewerHandle>()
    render(<LogViewer ref={ref} store={store} defaultFollow={false} defaultWrap="word" />)
    const g = await screen.findByRole("grid")
    await waitFor(() => expect(g).toHaveAttribute("aria-rowcount", "10000"))
    const spacer = g.querySelector<HTMLElement>('[data-slot="log-viewer-rows"]')!
    const height = () => parseFloat(spacer.style.getPropertyValue("--log-spacer-h"))
    const estimated = height()
    // Every long line takes one row more than estimated.
    const refined = async () => {
      const base = parseFloat(row(5_000)!.style.getPropertyValue("--log-row-h"))
      await waitFor(() => expect(height()).toBe(estimated + 400 * base))
    }
    return { g, ref, refined }
  }
  const middle = (n: number) =>
    parseFloat(row(n)!.style.getPropertyValue("--log-top")) + parseFloat(rowHeight(n)!) / 2

  it("keeps a jump centred when its scroll event arrives late", async () => {
    const { g, ref, refined } = await renderWordLog()
    busyMs = 200
    act(() => ref.current!.scrollToLine(5_000))
    await waitFor(() => expect(row(5_000)).not.toBeNull())
    expect(busyMs).toBe(0)
    await refined()
    await waitFor(() => expect(Math.abs(middle(5_000) - (g.scrollTop + 220))).toBeLessThanOrEqual(1))
  })

  it("lets the user scroll away right after a jump", async () => {
    const { g, ref, refined } = await renderWordLog()
    act(() => ref.current!.scrollToLine(5_000))
    // 100px up, in the same scroll event as the jump.
    g.scrollTop -= 100
    await waitFor(() => expect(row(5_000)).not.toBeNull())
    await refined()
    expect(middle(5_000) - (g.scrollTop + 220)).toBeGreaterThan(50)
  })

  it("pauses follow when the user scrolls up right after new lines", async () => {
    const store = createLogStore()
    stores.push(store)
    store.append("x\n".repeat(500))
    await logViewerIdle(store)
    const onFollow = vi.fn()
    render(<LogViewer store={store} onFollowChange={onFollow} />)
    const g = await screen.findByRole("grid")
    await waitFor(() => expect(g).toHaveAttribute("aria-rowcount", "500"))
    act(() => store.append("x\n".repeat(20)))
    await waitFor(() => expect(row(520)).not.toBeNull())
    expect(onFollow).not.toHaveBeenCalled()
    // A touch or scrollbar drag: no wheel event.
    act(() => {
      g.scrollTop -= 30
    })
    await waitFor(() => expect(onFollow).toHaveBeenLastCalledWith(false))
  })

  it("does not overwrite a user scroll whose event has not arrived when lines come in", async () => {
    const store = createLogStore()
    stores.push(store)
    store.append("x\n".repeat(500))
    await logViewerIdle(store)
    const onFollow = vi.fn()
    render(<LogViewer store={store} onFollowChange={onFollow} />)
    const g = await screen.findByRole("grid")
    act(() => store.append("x\n".repeat(20)))
    await waitFor(() => expect(row(520)).not.toBeNull())
    // The scroll event never comes: only the next lines can notice the move.
    const top = g.scrollTop - 30
    const stop = (event: Event) => event.stopImmediatePropagation()
    window.addEventListener("scroll", stop, true)
    try {
      g.scrollTop = top
      act(() => store.append("x\n".repeat(20)))
      await waitFor(() => expect(onFollow).toHaveBeenLastCalledWith(false))
      expect(g.scrollTop).toBe(top)
    } finally {
      window.removeEventListener("scroll", stop, true)
    }
  })
})
