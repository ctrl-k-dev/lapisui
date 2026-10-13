import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Textarea } from "@ctrl-k/lapis-react/components/textarea";

describe("Textarea", () => {
  it("renders a textbox with data-slot and merged className", () => {
    render(<Textarea aria-label="Bio" className="custom" />);
    const ta = screen.getByRole("textbox", { name: "Bio" });
    expect(ta.tagName).toBe("TEXTAREA");
    expect(ta).toHaveAttribute("data-slot", "textarea");
    expect(ta).toHaveClass("custom", "rounded-lg");
  });

  it("accepts multi-line typing and fires onChange", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Textarea aria-label="Bio" onChange={onChange} />);
    const ta = screen.getByRole("textbox");
    await user.type(ta, "a{Enter}b");
    expect(ta).toHaveValue("a\nb");
    expect(onChange).toHaveBeenCalled();
  });

  it("supports controlled value", async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Bio" value="fixed" onChange={() => {}} />);
    await user.type(screen.getByRole("textbox"), "x");
    expect(screen.getByRole("textbox")).toHaveValue("fixed");
  });

  it("blocks typing when disabled and exposes aria-invalid", async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Bio" disabled aria-invalid />);
    const ta = screen.getByRole("textbox");
    expect(ta).toBeDisabled();
    expect(ta).toBeInvalid();
    await user.type(ta, "abc");
    expect(ta).toHaveValue("");
  });

  it("has no axe violations", async () => {
    const { container } = render(<Textarea aria-label="Bio" />);
    await expectNoAxeViolations(container);
  });
});
