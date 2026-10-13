import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Button } from "@ctrl-k/lapis-react/components/button";
import {
  ButtonGroup,
  ButtonGroupSeparator,
  ButtonGroupText,
} from "@ctrl-k/lapis-react/components/button-group";

const ui = (
  <ButtonGroup aria-label="Actions" className="custom">
    <Button>One</Button>
    <ButtonGroupSeparator />
    <Button>Two</Button>
    <ButtonGroupText>Info</ButtonGroupText>
  </ButtonGroup>
);

describe("ButtonGroup", () => {
  it("is a named group with data-slot and merged className", () => {
    render(ui);
    const group = screen.getByRole("group", { name: "Actions" });
    expect(group).toHaveAttribute("data-slot", "button-group");
    expect(group).toHaveClass("custom");
  });

  it("records the orientation", () => {
    render(<ButtonGroup orientation="vertical" aria-label="v" />);
    expect(screen.getByRole("group")).toHaveAttribute("data-orientation", "vertical");
  });

  it("renders a separator and text part", () => {
    const { container } = render(ui);
    expect(screen.getByRole("separator")).toHaveAttribute("data-slot", "button-group-separator");
    expect(container.querySelector("[data-slot=button-group-text]")).toHaveTextContent("Info");
  });

  it("tabs through the buttons", async () => {
    const user = userEvent.setup();
    render(ui);
    await user.tab();
    expect(screen.getByRole("button", { name: "One" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Two" })).toHaveFocus();
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
