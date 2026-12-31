import { fireEvent, render, screen } from "@testing-library/react"
import { expect, it, vi } from "vitest"

import { A2uiSurface, type A2uiNode } from "@ctrl-k/lapis-react/components/a2ui"

it("renders host data and sends input and action changes to host callbacks", () => {
  const onChange = vi.fn()
  const onPress = vi.fn()
  function surface(note: string): A2uiNode {
    return {
      id: "root", component: "Column", children: [
        { id: "note", component: "TextField", label: "Reviewer note", value: note, onChange },
        { id: "submit", component: "Button", label: "Send", onPress },
      ],
    }
  }

  const { rerender } = render(<A2uiSurface root={surface("Original")} />)
  const input = screen.getByRole("textbox", { name: "Reviewer note" })
  fireEvent.change(input, { target: { value: "Revised" } })
  expect(onChange).toHaveBeenCalledWith("Revised")
  rerender(<A2uiSurface root={surface("Revised")} />)
  expect(screen.getByRole("textbox", { name: "Reviewer note" })).toBe(input)
  expect(input).toHaveValue("Revised")
  fireEvent.click(screen.getByRole("button", { name: "Send" }))
  expect(onPress).toHaveBeenCalledExactlyOnceWith()
})
