import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { RadioGroup, RadioGroupItem } from "@ctrl-k/lapis-react/components/radio-group";

const ui = (props: React.ComponentProps<typeof RadioGroup> = {}) => (
  <RadioGroup aria-label="Plan" {...props}>
    <RadioGroupItem value="free" aria-label="Free" />
    <RadioGroupItem value="pro" aria-label="Pro" />
    <RadioGroupItem value="team" aria-label="Team" />
  </RadioGroup>
);

describe("RadioGroup", () => {
  it("renders a radiogroup with named radios and data-slots", () => {
    render(ui({ className: "custom" }));
    const group = screen.getByRole("radiogroup", { name: "Plan" });
    expect(group).toHaveAttribute("data-slot", "radio-group");
    expect(group).toHaveClass("custom");
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    radios.forEach((r) => expect(r).toHaveAttribute("data-slot", "radio-group-item"));
    expect(screen.getByRole("radio", { name: "Free" })).toHaveAttribute("aria-checked", "false");
  });

  it("selects on click and reports onValueChange", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(ui({ onValueChange }));
    await user.click(screen.getByRole("radio", { name: "Pro" }));
    expect(screen.getByRole("radio", { name: "Pro" })).toHaveAttribute("aria-checked", "true");
    expect(onValueChange).toHaveBeenCalledWith("pro", expect.anything());
  });

  it("moves selection with arrow keys", async () => {
    const user = userEvent.setup();
    render(ui({ defaultValue: "free" }));
    screen.getByRole("radio", { name: "Free" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Pro" })).toHaveFocus();
    expect(screen.getByRole("radio", { name: "Pro" })).toHaveAttribute("aria-checked", "true");
  });

  it("keeps a controlled value until the parent changes it", async () => {
    const user = userEvent.setup();
    render(ui({ value: "free" }));
    await user.click(screen.getByRole("radio", { name: "Team" }));
    expect(screen.getByRole("radio", { name: "Free" })).toHaveAttribute("aria-checked", "true");
  });

  it("does not select when the group is disabled", async () => {
    const user = userEvent.setup();
    render(ui({ disabled: true }));
    await user.click(screen.getByRole("radio", { name: "Pro" }));
    expect(screen.getByRole("radio", { name: "Pro" })).toHaveAttribute("aria-checked", "false");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui({ defaultValue: "free" }));
    await expectNoAxeViolations(container);
  });
});
