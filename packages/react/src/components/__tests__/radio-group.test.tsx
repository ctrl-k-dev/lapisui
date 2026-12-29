import { render, screen } from "@testing-library/react";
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

  it("leaves the tab order while the group is disabled, and says it is disabled", async () => {
    const user = userEvent.setup();
    const page = (disabled: boolean) => (
      <>
        <button>Before</button>
        {ui({ defaultValue: "pro", disabled })}
        <button>After</button>
      </>
    );
    const { rerender } = render(page(true));
    expect(screen.getByRole("radiogroup")).toHaveAttribute("aria-disabled", "true");
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio).toHaveAttribute("tabindex", "-1");
      expect(radio).toHaveAttribute("aria-disabled", "true");
    }
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();

    rerender(page(false));
    await user.tab({ shift: true });
    expect(screen.getByRole("radio", { name: "Pro" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Team" })).toHaveFocus();
  });

  it.each([
    { name: "first", disabled: "free", defaultValue: undefined, lands: "Pro", next: "Team" },
    { name: "checked", disabled: "pro", defaultValue: "pro", lands: "Pro", next: "Team" },
  ])("stays reachable when only the $name item is disabled", async ({ disabled, defaultValue, lands, next }) => {
    const user = userEvent.setup();
    render(
      <RadioGroup aria-label="Plan" defaultValue={defaultValue}>
        {["Free", "Pro", "Team"].map((label) => (
          <RadioGroupItem
            key={label}
            value={label.toLowerCase()}
            aria-label={label}
            disabled={label.toLowerCase() === disabled}
          />
        ))}
      </RadioGroup>,
    );
    await user.tab();
    expect(screen.getByRole("radio", { name: lands })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: next })).toHaveFocus();
    expect(screen.getByRole("radio", { name: next })).toHaveAttribute("aria-checked", "true");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui({ defaultValue: "free" }));
    await expectNoAxeViolations(container);
  });
});
