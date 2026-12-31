import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  MessageAction,
  MessageActions,
  MessageCopyAction,
  MessageRegenerateAction,
} from "@ctrl-k/lapis-react/components/message-actions";
import { expectNoAxeViolations } from "./axe";
import { removeClipboard, stubClipboard } from "./clipboard";

describe("MessageActions", () => {
  it("is a labelled group of named icon buttons", () => {
    render(
      <MessageActions>
        <MessageCopyAction text="Hello" />
        <MessageRegenerateAction onClick={() => {}} />
      </MessageActions>
    );
    const group = screen.getByRole("group", { name: "Message actions" });
    expect(group).toContainElement(screen.getByRole("button", { name: "Copy" }));
    expect(group).toContainElement(screen.getByRole("button", { name: "Regenerate response" }));
  });

  it("hover reveal still keeps actions in the tab order and shows them on focus", async () => {
    const user = userEvent.setup();
    render(
      <MessageActions reveal="hover">
        <MessageAction label="Edit">E</MessageAction>
      </MessageActions>
    );
    const group = screen.getByRole("group");
    expect(group).toHaveAttribute("data-reveal", "hover");
    expect(group.className).toContain("focus-within:opacity-100");
    await user.tab();
    expect(screen.getByRole("button", { name: "Edit" })).toHaveFocus();
  });

  it("copy writes to the clipboard and announces Copied", async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();
    render(<MessageCopyAction text="Answer text" onCopy={onCopy} />);
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(onCopy).toHaveBeenCalledWith("Answer text");
    await expect(navigator.clipboard.readText()).resolves.toBe("Answer text");
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Copied"));
  });

  it.each([
    ["the browser refuses", () => void stubClipboard(() => Promise.reject(new Error("denied")))],
    ["there is no clipboard", removeClipboard],
  ])("copy says it failed and doesn't call onCopy when %s", async (_name, stub) => {
    const user = userEvent.setup();
    stub();
    const onCopy = vi.fn();
    render(<MessageCopyAction text="Answer text" errorLabel="Copying failed" onCopy={onCopy} />);
    const button = screen.getByRole("button", { name: "Copy" });
    await user.click(button);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/^Copying failed$/));
    expect(button).not.toHaveAttribute("data-copied");
    expect(document.querySelector("[data-slot=tooltip-content]")).toHaveTextContent("Copying failed");
    expect(onCopy).not.toHaveBeenCalled();
  });

  it("regenerate is keyboard operable", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<MessageRegenerateAction onClick={onClick} />);
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <MessageActions>
        <MessageCopyAction text="Hello" />
        <MessageRegenerateAction />
      </MessageActions>
    );
    await expectNoAxeViolations(container);
  });
});
