import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

import { CodeBlock } from "@ctrl-k/lapis-react/components/code-block"

import { expectNoAxeViolations } from "./axe"
import { stubClipboard } from "./clipboard"

it("renders source as text and keeps the clipboard value through highlighting", async () => {
  const user = userEvent.setup()
  const writeText = stubClipboard()
  const code = "<example>\n\n"
  const { container, rerender } = render(<CodeBlock code={code} showLineNumbers />)
  const displayed = container.querySelector("pre code")
  expect(displayed?.textContent).toBe(code)
  expect(displayed?.querySelector("example")).toBeNull()

  rerender(<CodeBlock code={code} tokens={[[{ content: "<example>", color: "red" }], [], []]} showLineNumbers />)
  expect(displayed?.textContent).toBe(code)
  expect(displayed?.querySelector("example")).toBeNull()

  await user.tab()
  const copy = screen.getByRole("button", { name: "Copy code" })
  expect(copy).toHaveFocus()
  await user.keyboard("{Enter}")
  expect(writeText).toHaveBeenCalledExactlyOnceWith(code)
  expect(screen.getByRole("status")).toHaveTextContent("Copied")
  await expectNoAxeViolations(container)
  vi.restoreAllMocks()
})
