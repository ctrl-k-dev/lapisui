import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChatMessage } from "@ctrl-k/lapis-react/components/chat-message";
import { expectNoAxeViolations } from "./axe";

describe("ChatMessage", () => {
  it("user messages align end with an sr-only speaker label and no AI label", () => {
    const { container } = render(<ChatMessage role="user">Hi there</ChatMessage>);
    const message = container.querySelector("[data-slot=chat-message]")!;
    expect(message).toHaveAttribute("data-align", "end");
    expect(message).toHaveTextContent("You said: Hi there");
    expect(container.querySelector("[data-slot=ai-label]")).toBeNull();
  });

  it("assistant messages carry the AI label and speaker text", () => {
    const { container } = render(
      <ChatMessage role="assistant" name="Lapis Assistant">Here is a summary.</ChatMessage>
    );
    expect(container.querySelector("[data-slot=chat-message]")).toHaveAttribute("data-align", "start");
    expect(container.querySelector("[data-slot=ai-label]")).toHaveTextContent("AI");
    expect(screen.getByText("Assistant said:")).toHaveClass("sr-only");
  });

  it("sets aria-busy while streaming and shows the pending indicator", () => {
    const { container, rerender } = render(<ChatMessage role="assistant" status="pending" pendingLabel="Searching 3 documents…" />);
    const content = container.querySelector("[data-slot=chat-message-content]")!;
    expect(content).toHaveAttribute("aria-busy", "true");
    expect(content).toHaveTextContent("Searching 3 documents…");
    expect(content).not.toHaveAttribute("aria-live");
    rerender(<ChatMessage role="assistant" status="streaming">Partial</ChatMessage>);
    expect(container.querySelector("[data-slot=chat-message-content]")).toHaveAttribute("aria-busy", "true");
    rerender(<ChatMessage role="assistant" status="done">Done</ChatMessage>);
    expect(container.querySelector("[data-slot=chat-message-content]")).not.toHaveAttribute("aria-busy");
  });

  it("renders system messages as a marker and errors on a destructive bubble", () => {
    const { container, rerender } = render(<ChatMessage role="system">Conversation started</ChatMessage>);
    expect(container.querySelector("[data-slot=chat-message]")).toHaveTextContent("System: Conversation started");
    rerender(<ChatMessage role="assistant" status="error">Couldn't reach the model.</ChatMessage>);
    expect(container.querySelector("[data-slot=bubble]")).toHaveAttribute("data-variant", "destructive");
  });

  it("aiLabel can be customised or hidden", () => {
    const { container, rerender } = render(<ChatMessage role="tool" name="search_docs" aiLabel={false}>{"{}"}</ChatMessage>);
    expect(container.querySelector("[data-slot=ai-label]")).toBeNull();
    rerender(<ChatMessage role="assistant" aiLabel={<span data-testid="custom">Drafted by AI</span>}>x</ChatMessage>);
    expect(screen.getByTestId("custom")).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <div>
        <ChatMessage role="system">Today</ChatMessage>
        <ChatMessage role="user">Hello</ChatMessage>
        <ChatMessage role="tool" name="search_docs">3 results</ChatMessage>
        <ChatMessage role="assistant" status="streaming">Working on it</ChatMessage>
      </div>
    );
    await expectNoAxeViolations(container);
  });
});
