import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group";

const ui = (props: React.ComponentProps<typeof ToggleGroup> = {}) => (
  <ToggleGroup aria-label="Alignment" {...props}>
    <ToggleGroupItem value="left" aria-label="Left" />
    <ToggleGroupItem value="center" aria-label="Center" />
    <ToggleGroupItem value="right" aria-label="Right" />
  </ToggleGroup>
);

describe("ToggleGroup", () => {
  it("renders a group of pressed-state buttons with data-slots", () => {
    render(ui({ className: "custom" }));
    const group = screen.getByRole("group", { name: "Alignment" });
    expect(group).toHaveAttribute("data-slot", "toggle-group");
    expect(group).toHaveClass("custom");
    const items = screen.getAllByRole("button");
    expect(items).toHaveLength(3);
    items.forEach((i) => {
      expect(i).toHaveAttribute("data-slot", "toggle-group-item");
      expect(i).toHaveAttribute("aria-pressed", "false");
    });
  });

  it("is single-select by default and reports onValueChange", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(ui({ onValueChange }));
    await user.click(screen.getByRole("button", { name: "Left" }));
    await user.click(screen.getByRole("button", { name: "Right" }));
    expect(onValueChange).toHaveBeenLastCalledWith(["right"], expect.anything());
    expect(screen.getByRole("button", { name: "Left" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Right" })).toHaveAttribute("aria-pressed", "true");
  });

  it("allows several pressed items with multiple", async () => {
    const user = userEvent.setup();
    render(ui({ multiple: true }));
    await user.click(screen.getByRole("button", { name: "Left" }));
    await user.click(screen.getByRole("button", { name: "Center" }));
    expect(screen.getByRole("button", { name: "Left" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Center" })).toHaveAttribute("aria-pressed", "true");
  });

  it("moves focus with arrow keys", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.tab();
    expect(screen.getByRole("button", { name: "Left" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: "Center" })).toHaveFocus();
  });

  it("does not toggle when the group is disabled", async () => {
    const user = userEvent.setup();
    render(ui({ disabled: true }));
    await user.click(screen.getByRole("button", { name: "Left" }));
    expect(screen.getByRole("button", { name: "Left" })).toHaveAttribute("aria-pressed", "false");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui({ defaultValue: ["left"] }));
    await expectNoAxeViolations(container);
  });
});
