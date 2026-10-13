import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChatStatus, ChatStatusIndicator } from "@ctrl-k/lapis-react/components/chat-status";
import { expectNoAxeViolations } from "./axe";

describe("ChatStatus", () => {
  it("is an sr-only polite status that is empty while idle", () => {
    render(<ChatStatus status="idle" />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
    expect(status).toHaveClass("sr-only");
    expect(status).toBeEmptyDOMElement();
  });

  it("keeps the same text from submitted to streaming so it announces once", () => {
    const { rerender } = render(<ChatStatus status="submitted" />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Assistant is responding");
    rerender(<ChatStatus status="streaming" />);
    expect(status).toHaveTextContent("Assistant is responding");
    rerender(<ChatStatus status="done" />);
    expect(status).toHaveTextContent("Response complete");
    rerender(<ChatStatus status="stopped" />);
    expect(status).toHaveTextContent("Response stopped");
  });

  it("supports custom messages and one-off messages", () => {
    const { rerender } = render(<ChatStatus status="done" messages={{ done: "Answer ready" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Answer ready");
    rerender(<ChatStatus status="done" message="Copied" />);
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
  });

  it("indicator is visible text, not a live region", async () => {
    const { container } = render(<ChatStatusIndicator>Searching 3 documents…</ChatStatusIndicator>);
    const indicator = container.querySelector("[data-slot=chat-status-indicator]")!;
    expect(indicator).toHaveTextContent("Searching 3 documents…");
    expect(indicator).not.toHaveAttribute("aria-live");
    expect(indicator.querySelector(".animate-shimmer")).toHaveAttribute("aria-hidden", "true");
    await expectNoAxeViolations(container);
  });
});
