import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
} from "@ctrl-k/lapis-react/components/input-group";

const ui = (onClick = vi.fn()) => (
  <InputGroup className="custom">
    <InputGroupAddon>
      <InputGroupText>https://</InputGroupText>
    </InputGroupAddon>
    <InputGroupInput aria-label="Domain" />
    <InputGroupAddon align="inline-end">
      <InputGroupButton aria-label="Copy" onClick={onClick} />
    </InputGroupAddon>
  </InputGroup>
);

describe("InputGroup", () => {
  it("renders a group with data-slots and merged className", () => {
    const { container } = render(ui());
    const group = container.querySelector("[data-slot=input-group]");
    expect(group).toHaveAttribute("role", "group");
    expect(group).toHaveClass("custom");
    expect(screen.getByRole("textbox", { name: "Domain" })).toHaveAttribute("data-slot", "input-group-control");
    const addons = container.querySelectorAll("[data-slot=input-group-addon]");
    expect(addons).toHaveLength(2);
    expect(addons[1]).toHaveAttribute("data-align", "inline-end");
  });

  it("focuses the input when the addon is clicked", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByText("https://"));
    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("does not steal focus when an addon button is clicked, and it is type=button", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(ui(onClick));
    const btn = screen.getByRole("button", { name: "Copy" });
    expect(btn).toHaveAttribute("type", "button");
    await user.click(btn);
    expect(onClick).toHaveBeenCalled();
    expect(screen.getByRole("textbox")).not.toHaveFocus();
  });

  it("supports a textarea control", async () => {
    const user = userEvent.setup();
    render(
      <InputGroup>
        <InputGroupTextarea aria-label="Notes" />
      </InputGroup>
    );
    const ta = screen.getByRole("textbox", { name: "Notes" });
    expect(ta).toHaveAttribute("data-slot", "input-group-control");
    await user.type(ta, "hi");
    expect(ta).toHaveValue("hi");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui());
    await expectNoAxeViolations(container);
  });
});
