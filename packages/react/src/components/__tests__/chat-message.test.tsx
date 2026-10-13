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

  it("renders assistant content as Markdown and other roles as text", () => {
    const { container, rerender } = render(
      <ChatMessage role="assistant" status="streaming" content={"## Plans\n\n- **Team**\n\n```ts\nconst sso ="} />
    );
    const markdown = container.querySelector("[data-slot=markdown]")!;
    expect(markdown).toHaveAttribute("data-streaming", "true");
    expect(screen.getByRole("heading", { level: 2, name: "Plans" })).toBeInTheDocument();
    expect(container.querySelector("pre code")).toHaveTextContent("const sso =");
    rerender(<ChatMessage role="user" content="**not bold**" />);
    expect(container.querySelector("[data-slot=markdown]")).toBeNull();
    expect(container.querySelector("[data-slot=chat-message-content]")).toHaveTextContent("You said: **not bold**");
  });

  it("renderContent overrides how content renders", () => {
    render(
      <ChatMessage
        role="assistant"
        status="streaming"
        content="raw"
        renderContent={(text, { streaming, role }) => <p data-testid="custom">{`${role}:${streaming}:${text}`}</p>}
      />
    );
    expect(screen.getByTestId("custom")).toHaveTextContent("assistant:true:raw");
  });

  it("shows the pending indicator when content is empty", () => {
    const { container } = render(<ChatMessage role="assistant" status="pending" content="" pendingLabel="Searching…" />);
    expect(container.querySelector("[data-slot=chat-message-content]")).toHaveTextContent("Searching…");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <div>
        <ChatMessage role="system">Today</ChatMessage>
        <ChatMessage role="user">Hello</ChatMessage>
        <ChatMessage role="tool" name="search_docs">3 results</ChatMessage>
        <ChatMessage role="assistant" status="streaming">Working on it</ChatMessage>
        <ChatMessage role="assistant" content={"Use the [docs](https://example.com).\n\n| A | B |\n| - | - |\n| 1 | 2 |"} />
      </div>
    );
    await expectNoAxeViolations(container);
  });
});
