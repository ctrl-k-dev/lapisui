import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CopyField } from "@ctrl-k/lapis-react/components/copy-field";
import { expectNoAxeViolations } from "./axe";
import { removeClipboard, stubClipboard } from "./clipboard";

describe("CopyField", () => {
  it("shows a read-only value that focus selects, and copies it", async () => {
    const user = userEvent.setup();
    const writeText = stubClipboard();
    const { container } = render(<CopyField label="Token" value="tok_123" id="token" className="max-w-sm" />);
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Token" });
    expect(input).toHaveValue("tok_123");
    expect(input).toHaveAttribute("readonly");
    await user.tab();
    expect(input).toHaveFocus();
    expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe("tok_123");
    await user.tab();
    expect(screen.getByRole("button", { name: "Copy Token" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(writeText).toHaveBeenCalledExactlyOnceWith("tok_123");
    expect(screen.getByRole("status")).toHaveTextContent(/^Copied$/);
    expect(container.firstElementChild).toHaveAttribute("id", "token");
    expect(container.firstElementChild).toHaveClass("max-w-sm");
    await expectNoAxeViolations(container);
  });

  it("shows a value with line breaks in a textarea and copies it as it is", async () => {
    const writeText = stubClipboard();
    const value = "cd web\r\npnpm install";
    const { container } = render(<CopyField label="Commands" value={value} />);
    expect(screen.getByRole("textbox", { name: "Commands" }).tagName).toBe("TEXTAREA");
    await act(async () => void fireEvent.click(screen.getByRole("button")));
    expect(writeText).toHaveBeenCalledExactlyOnceWith(value);
    await expectNoAxeViolations(container);
  });

  it("takes every text from its props", async () => {
    removeClipboard();
    render(<CopyField label="Jeton" value="tok_123" copyLabel="Copier le jeton" copiedLabel="Copié" errorLabel="Échec" />);
    const button = screen.getByRole("button", { name: "Copier le jeton" });
    await act(async () => void fireEvent.click(button));
    expect(screen.getByRole("status")).toHaveTextContent("Échec");
    stubClipboard();
    await act(async () => void fireEvent.click(button));
    expect(screen.getByRole("status")).toHaveTextContent("Copié");
  });
});
