import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@ctrl-k/lapis-react/components/resizable";

function Example({ withHandle = false, orientation }: { withHandle?: boolean; orientation?: "horizontal" | "vertical" }) {
  return (
    <ResizablePanelGroup orientation={orientation} className="custom-group">
      <ResizablePanel id="one" defaultSize="50%">
        One
      </ResizablePanel>
      <ResizableHandle withHandle={withHandle} aria-label="Resize panels" />
      <ResizablePanel id="two" defaultSize="50%">
        Two
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

describe("Resizable", () => {
  it("renders panels, a group and data-slots", () => {
    const { container } = render(<Example />);
    expect(screen.getByText("One")).toBeInTheDocument();
    expect(screen.getByText("Two")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=resizable-panel-group]")).toHaveClass("custom-group");
    expect(container.querySelectorAll("[data-slot=resizable-panel]")).toHaveLength(2);
  });

  it("lets height and width classes size the group (no inline 100%)", () => {
    const { container } = render(<Example />);
    const group = container.querySelector<HTMLElement>("[data-slot=resizable-panel-group]")!;
    expect(group.style.height).toBe("");
    expect(group.style.width).toBe("");
  });

  it("renders the handle as a focusable separator with an accessible name", () => {
    render(<Example />);
    const handle = screen.getByRole("separator", { name: "Resize panels" });
    expect(handle).toHaveAttribute("data-slot", "resizable-handle");
    expect(handle).toHaveAttribute("tabindex", "0");
    handle.focus();
    expect(handle).toHaveFocus();
  });

  it("orients the handle across the group direction", () => {
    const { unmount } = render(<Example />);
    expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "vertical");
    unmount();
    render(<Example orientation="vertical" />);
    expect(screen.getByRole("separator")).toHaveAttribute("aria-orientation", "horizontal");
  });

  it("renders a decorative grip when withHandle is set", () => {
    const { container } = render(<Example withHandle />);
    const grip = container.querySelector("[data-slot=resizable-handle-grip]");
    expect(grip).toBeInTheDocument();
    expect(grip).toHaveAttribute("aria-hidden", "true");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Example withHandle />);
    await expectNoAxeViolations(container);
  });
});
