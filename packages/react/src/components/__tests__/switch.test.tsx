import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Switch } from "@ctrl-k/lapis-react/components/switch";

describe("Switch", () => {
  it("renders with the switch role and data-slots", () => {
    render(<Switch aria-label="Wi-Fi" className="custom" />);
    const sw = screen.getByRole("switch", { name: "Wi-Fi" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(sw).toHaveAttribute("data-slot", "switch");
    expect(sw).toHaveClass("custom");
    expect(sw.querySelector("[data-slot=switch-thumb]")).toBeInTheDocument();
  });

  it("toggles with click and Space (uncontrolled)", async () => {
    const user = userEvent.setup();
    render(<Switch aria-label="Wi-Fi" />);
    const sw = screen.getByRole("switch");
    await user.click(sw);
    expect(sw).toHaveAttribute("aria-checked", "true");
    await user.keyboard(" ");
    expect(sw).toHaveAttribute("aria-checked", "false");
  });

  it("calls onCheckedChange and respects controlled checked", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Wi-Fi" checked={false} onCheckedChange={onCheckedChange} />);
    const sw = screen.getByRole("switch");
    await user.click(sw);
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything());
    expect(sw).toHaveAttribute("aria-checked", "false");
  });

  it("does not toggle when disabled", async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();
    render(<Switch aria-label="Wi-Fi" disabled onCheckedChange={onCheckedChange} />);
    await user.click(screen.getByRole("switch"));
    expect(onCheckedChange).not.toHaveBeenCalled();
  });

  it("has no axe violations", async () => {
    const { container } = render(<Switch aria-label="Wi-Fi" />);
    await expectNoAxeViolations(container);
  });
});
