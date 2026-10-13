import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox";
import { expectNoAxeViolations } from "./axe";

describe("Checkbox", () => {
  it("renders with the checkbox role", () => {
    render(<Checkbox aria-label="Accept" />);
    expect(screen.getByRole("checkbox", { name: "Accept" })).toHaveAttribute("aria-checked", "false");
  });

  it("toggles aria-checked on click and Space", async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="Accept" />);
    const box = screen.getByRole("checkbox");
    await user.click(box);
    expect(box).toHaveAttribute("aria-checked", "true");
    box.focus();
    await user.keyboard(" ");
    expect(box).toHaveAttribute("aria-checked", "false");
  });

  it("does not toggle when disabled", async () => {
    const user = userEvent.setup();
    render(<Checkbox aria-label="Accept" disabled />);
    const box = screen.getByRole("checkbox");
    expect(box.hasAttribute("disabled") || box.getAttribute("aria-disabled") === "true").toBe(true);
    await user.click(box);
    expect(box).toHaveAttribute("aria-checked", "false");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Checkbox aria-label="Accept" />);
    await expectNoAxeViolations(container);
  });
});
