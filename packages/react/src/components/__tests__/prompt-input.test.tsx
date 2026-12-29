import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  PromptInput,
  PromptInputAttachButton,
  PromptInputFooter,
  PromptInputHint,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  PromptSuggestion,
  PromptSuggestions,
  type PromptInputProps,
} from "@ctrl-k/lapis-react/components/prompt-input";
import { expectNoAxeViolations } from "./axe";

function Composer(props: PromptInputProps & { onFiles?: (files: File[]) => void }) {
  const { onFiles = () => {}, ...rest } = props;
  return (
    <PromptInput {...rest}>
      <PromptInputTextarea />
      <PromptInputFooter>
        <PromptInputTools>
          <PromptInputAttachButton onFiles={onFiles} />
          <PromptInputHint />
        </PromptInputTools>
        <PromptInputSubmit />
      </PromptInputFooter>
    </PromptInput>
  );
}

describe("PromptInput", () => {
  it("labels the textarea and links the keyboard hint", () => {
    render(<Composer />);
    const textarea = screen.getByRole("textbox", { name: "Message" });
    expect(textarea).toHaveAccessibleDescription("Enter to send, Shift+Enter for a new line");
  });

  it("Enter submits the trimmed text and clears; focus stays in the textarea", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Composer onSubmit={onSubmit} />);
    const textarea = screen.getByRole("textbox", { name: "Message" });
    await user.click(textarea);
    await user.keyboard("  Hello  {Enter}");
    expect(onSubmit).toHaveBeenCalledWith("Hello");
    expect(textarea).toHaveValue("");
    expect(textarea).toHaveFocus();
  });

  it("Shift+Enter inserts a newline instead of submitting", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Composer onSubmit={onSubmit} />);
    const textarea = screen.getByRole("textbox", { name: "Message" });
    await user.click(textarea);
    await user.keyboard("a{Shift>}{Enter}{/Shift}b");
    expect(textarea).toHaveValue("a\nb");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps the draft when onSubmit returns false", async () => {
    const user = userEvent.setup();
    render(<Composer onSubmit={() => false} />);
    const textarea = screen.getByRole("textbox", { name: "Message" });
    await user.type(textarea, "Draft{Enter}");
    expect(textarea).toHaveValue("Draft");
  });

  it("Send is aria-disabled (still focusable) while the draft is empty", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Composer onSubmit={onSubmit} />);
    const send = screen.getByRole("button", { name: "Send message" });
    expect(send).toHaveAttribute("aria-disabled", "true");
    expect(send).not.toBeDisabled();
    await user.click(send);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("a blocked Send or Stop doesn't call onClick", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const ui = (props: React.ComponentProps<typeof PromptInput>) => (
      <PromptInput {...props}>
        <PromptInputTextarea />
        <PromptInputSubmit onClick={onClick} />
      </PromptInput>
    );
    const { rerender } = render(ui({}));
    await user.click(screen.getByRole("button", { name: "Send message" }));
    rerender(ui({ status: "streaming" }));
    await user.click(screen.getByRole("button", { name: "Stop generating" }));
    expect(onClick).not.toHaveBeenCalled();
    rerender(ui({ status: "streaming", onStop: () => {} }));
    await user.click(screen.getByRole("button", { name: "Stop generating" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("while pending, swaps Send for a focusable Stop and ignores Enter", async () => {
    const user = userEvent.setup();
    const onStop = vi.fn();
    const onSubmit = vi.fn();
    render(<Composer status="streaming" onStop={onStop} onSubmit={onSubmit} defaultValue="Next question" />);
    expect(screen.queryByRole("button", { name: "Send message" })).not.toBeInTheDocument();
    const stop = screen.getByRole("button", { name: "Stop generating" });
    const textarea = screen.getByRole("textbox", { name: "Message" });
    expect(textarea).toHaveAccessibleDescription("Wait for the response or stop it to send another message.");
    await user.click(textarea);
    await user.keyboard("{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
    await user.tab();
    await user.tab();
    expect(stop).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it("Stop does not resubmit the draft when status returns to ready", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    function Stoppable() {
      const [status, setStatus] = useState<PromptInputProps["status"]>("streaming");
      return <Composer status={status} onStop={() => setStatus("ready")} onSubmit={onSubmit} defaultValue="Kept draft" />;
    }
    render(<Stoppable />);
    const stop = screen.getByRole("button", { name: "Stop generating" });
    await user.click(stop);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send message" })).toHaveFocus();
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("Kept draft");
  });

  it("disabled composer explains why", () => {
    render(<Composer disabled disabledReason="Daily limit reached. It resets at 09:00." />);
    const textarea = screen.getByRole("textbox", { name: "Message" });
    expect(textarea).toBeDisabled();
    expect(textarea).toHaveAccessibleDescription(expect.stringContaining("Daily limit reached"));
  });

  it("attach button opens a hidden file input and reports files", async () => {
    const user = userEvent.setup();
    const onFiles = vi.fn();
    const { container } = render(<Composer onFiles={onFiles} />);
    expect(screen.getByRole("button", { name: "Attach files" })).toBeInTheDocument();
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(["x"], "notes.txt", { type: "text/plain" });
    await user.upload(input, file);
    expect(onFiles).toHaveBeenCalledWith([file]);
  });

  it("suggestions are buttons in a labelled group", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <PromptSuggestions>
        <PromptSuggestion onSelect={onSelect}>Summarize this thread</PromptSuggestion>
        <PromptSuggestion onSelect={onSelect} prompt="Draft a reply to the last email">Draft a reply</PromptSuggestion>
      </PromptSuggestions>
    );
    expect(screen.getByRole("group", { name: "Suggestions" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Summarize this thread" }));
    await user.click(screen.getByRole("button", { name: "Draft a reply" }));
    expect(onSelect.mock.calls).toEqual([["Summarize this thread"], ["Draft a reply to the last email"]]);
  });

  it("has no axe violations (ready and streaming)", async () => {
    const { container, rerender } = render(<Composer />);
    await expectNoAxeViolations(container);
    rerender(<Composer status="streaming" onStop={() => {}} />);
    await expectNoAxeViolations(container);
  });
});
