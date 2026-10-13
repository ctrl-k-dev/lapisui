import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ctrl-k/lapis-react/components/select";
import { expectNoAxeViolations } from "./axe";

const ui = (props: { disabled?: boolean } = {}) => (
  <Select defaultValue="apple" {...props}>
    <SelectTrigger aria-label="Fruit">
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="apple">Apple</SelectItem>
      <SelectItem value="banana">Banana</SelectItem>
    </SelectContent>
  </Select>
);

describe("Select", () => {
  it("renders a combobox trigger showing the value", () => {
    render(ui());
    const trigger = screen.getByRole("combobox", { name: "Fruit" });
    expect(trigger).toHaveTextContent("apple");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("opens with Enter and picks an option with the keyboard", async () => {
    const user = userEvent.setup();
    render(ui());
    const trigger = screen.getByRole("combobox");
    await user.tab();
    expect(trigger).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    await user.click(await screen.findByRole("option", { name: "Banana" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
    expect(trigger).toHaveTextContent("banana");
  });

  it("opens with Space", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    await user.keyboard(" ");
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
  });

  it("does not open when disabled", async () => {
    const user = userEvent.setup();
    render(ui({ disabled: true }));
    const trigger = screen.getByRole("combobox");
    expect(trigger.hasAttribute("disabled") || trigger.getAttribute("aria-disabled") === "true").toBe(true);
    await user.click(trigger);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("has no axe violations (closed)", async () => {
    const { container } = render(ui());
    await expectNoAxeViolations(container);
  });
});
