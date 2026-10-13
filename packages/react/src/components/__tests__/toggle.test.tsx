import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Toggle } from "@ctrl-k/lapis-react/components/toggle";

describe("Toggle", () => {
  it("renders a button with aria-pressed and data-slot", () => {
    render(<Toggle aria-label="Bold" className="custom" />);
    const t = screen.getByRole("button", { name: "Bold" });
    expect(t).toHaveAttribute("aria-pressed", "false");
    expect(t).toHaveAttribute("data-slot", "toggle");
    expect(t).toHaveClass("custom");
  });

  it("toggles with click, Enter and Space", async () => {
    const user = userEvent.setup();
    render(<Toggle aria-label="Bold" />);
    const t = screen.getByRole("button");
    await user.click(t);
    expect(t).toHaveAttribute("aria-pressed", "true");
    await user.keyboard("{Enter}");
    expect(t).toHaveAttribute("aria-pressed", "false");
    await user.keyboard(" ");
    expect(t).toHaveAttribute("aria-pressed", "true");
  });

  it("supports controlled pressed with onPressedChange", async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(<Toggle aria-label="Bold" pressed={false} onPressedChange={onPressedChange} />);
    await user.click(screen.getByRole("button"));
    expect(onPressedChange).toHaveBeenCalledWith(true, expect.anything());
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
  });

  it("ignores interaction when disabled", async () => {
    const user = userEvent.setup();
    const onPressedChange = vi.fn();
    render(<Toggle aria-label="Bold" disabled onPressedChange={onPressedChange} />);
    await user.click(screen.getByRole("button"));
    expect(onPressedChange).not.toHaveBeenCalled();
  });

  it("has no axe violations", async () => {
    const { container } = render(<Toggle aria-label="Bold" />);
    await expectNoAxeViolations(container);
  });
});
