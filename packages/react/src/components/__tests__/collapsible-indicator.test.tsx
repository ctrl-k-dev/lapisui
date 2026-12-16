import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Button } from "@ctrl-k/lapis-react/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleIndicator,
  CollapsibleTrigger,
} from "@ctrl-k/lapis-react/components/collapsible";

const ui = (
  <Collapsible>
    <CollapsibleTrigger render={<Button variant="ghost" size="sm" />}>
      By stage
      <CollapsibleIndicator />
    </CollapsibleTrigger>
    <CollapsibleContent>Releases by stage</CollapsibleContent>
  </Collapsible>
);

describe("CollapsibleIndicator", () => {
  it("is a decorative chevron that the trigger's name ignores", () => {
    const { container } = render(ui);
    const icon = container.querySelector("[data-slot=collapsible-indicator]")!;
    expect(icon.tagName.toLowerCase()).toBe("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveAttribute("data-icon", "inline-end");
    expect(screen.getByRole("button")).toHaveAccessibleName("By stage");
  });

  it("rotates from the trigger's data-panel-open, also when the trigger is a Button", async () => {
    const user = userEvent.setup();
    const { container } = render(ui);
    const trigger = screen.getByRole("button", { name: "By stage" });
    const icon = container.querySelector("[data-slot=collapsible-indicator]")!;
    expect(trigger).toHaveAttribute("data-slot", "collapsible-trigger");
    expect(icon).toHaveClass("in-data-panel-open:rotate-180", "motion-reduce:transition-none");
    expect(icon.closest("[data-panel-open]")).toBeNull();
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(icon.closest("[data-panel-open]")).toBe(trigger);
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
