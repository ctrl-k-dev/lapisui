import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AiLabel } from "@ctrl-k/lapis-react/components/ai-label";
import { expectNoAxeViolations } from "./axe";

describe("AiLabel", () => {
  it("renders a text label with a decorative sparkle", () => {
    const { container } = render(<AiLabel>Summarized by AI</AiLabel>);
    const label = container.querySelector("[data-slot=ai-label]")!;
    expect(label).toHaveTextContent("Summarized by AI");
    expect(label.tagName).toBe("SPAN");
    expect(label.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("defaults to 'AI' and marks pending state", () => {
    const { container } = render(<AiLabel pending />);
    const label = container.querySelector("[data-slot=ai-label]")!;
    expect(label).toHaveTextContent("AI");
    expect(label).toHaveAttribute("data-pending", "true");
  });

  it("with an explainer, is a button that opens a popover and returns focus on Escape", async () => {
    const user = userEvent.setup();
    render(<AiLabel explainer="Generated from your last 30 days of tickets.">Summarized by AI</AiLabel>);
    const trigger = screen.getByRole("button", { name: "Summarized by AI, show explanation" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await user.tab();
    expect(trigger).toHaveFocus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "About this AI content" });
    expect(dialog).toHaveAccessibleDescription("Generated from your last 30 days of tickets.");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <div>
        <AiLabel>AI</AiLabel>
        <AiLabel variant="inline" explainer="Why">Suggested by AI</AiLabel>
      </div>
    );
    await expectNoAxeViolations(container);
  });
});
