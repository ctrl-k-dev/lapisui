import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd";

describe("Kbd", () => {
  it("renders a kbd element with data-slot and merged className", () => {
    render(<Kbd className="custom">Esc</Kbd>);
    const kbd = screen.getByText("Esc");
    expect(kbd.tagName).toBe("KBD");
    expect(kbd).toHaveAttribute("data-slot", "kbd");
    expect(kbd).toHaveClass("custom");
  });

  it("groups several keys", () => {
    const { container } = render(
      <KbdGroup className="grp">
        <Kbd>Ctrl</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    );
    const group = container.querySelector("[data-slot=kbd-group]");
    expect(group).toHaveClass("grp");
    expect(group?.querySelectorAll("kbd")).toHaveLength(2);
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <KbdGroup>
        <Kbd>Ctrl</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    );
    await expectNoAxeViolations(container);
  });
});
