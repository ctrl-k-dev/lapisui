import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Input } from "@ctrl-k/lapis-react/components/input";

describe("Input", () => {
  it("renders a textbox with data-slot and merged className", () => {
    render(<Input aria-label="Name" className="custom" placeholder="Jane" />);
    const input = screen.getByRole("textbox", { name: "Name" });
    expect(input).toHaveAttribute("data-slot", "input");
    expect(input).toHaveClass("custom", "rounded-lg");
    expect(input).toHaveAttribute("placeholder", "Jane");
  });

  it("accepts typing (uncontrolled) and fires onChange", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Input aria-label="Name" onChange={onChange} />);
    const input = screen.getByRole("textbox");
    await user.type(input, "abc");
    expect(input).toHaveValue("abc");
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it("honours the type prop", () => {
    render(<Input aria-label="Secret" type="password" />);
    expect(screen.getByLabelText("Secret")).toHaveAttribute("type", "password");
    render(<Input aria-label="Mail" type="email" />);
    expect(screen.getByRole("textbox", { name: "Mail" })).toHaveAttribute("type", "email");
  });

  it("blocks typing when disabled", async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Name" disabled />);
    const input = screen.getByRole("textbox");
    expect(input).toBeDisabled();
    await user.type(input, "abc");
    expect(input).toHaveValue("");
  });

  it("passes aria-invalid through", () => {
    render(<Input aria-label="Name" aria-invalid />);
    expect(screen.getByRole("textbox")).toBeInvalid();
  });

  it("has no axe violations", async () => {
    const { container } = render(<Input aria-label="Name" />);
    await expectNoAxeViolations(container);
  });
});
