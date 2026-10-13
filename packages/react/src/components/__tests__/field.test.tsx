import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@ctrl-k/lapis-react/components/field";
import { Input } from "@ctrl-k/lapis-react/components/input";
import { expectNoAxeViolations } from "./axe";

const ui = (invalid = false) => (
  <FieldSet>
    <FieldLegend>Account</FieldLegend>
    <FieldGroup>
      <Field data-invalid={invalid || undefined} className="custom">
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <Input id="email" aria-describedby="email-desc email-err" aria-invalid={invalid || undefined} />
        <FieldDescription id="email-desc">We never share it.</FieldDescription>
        {invalid && <FieldError id="email-err">Email is required.</FieldError>}
      </Field>
    </FieldGroup>
  </FieldSet>
);

describe("Field", () => {
  it("renders a group with data-slots and merged className", () => {
    const { container } = render(ui());
    const field = container.querySelector("[data-slot=field]");
    expect(field).toHaveAttribute("role", "group");
    expect(field).toHaveAttribute("data-orientation", "vertical");
    expect(field).toHaveClass("custom");
    for (const slot of ["field-set", "field-legend", "field-group", "field-label", "field-description"]) {
      expect(container.querySelector(`[data-slot=${slot}]`), slot).toBeInTheDocument();
    }
    expect(screen.getByRole("group", { name: "Account" })).toBeInTheDocument();
  });

  it("wires the label to the control and the description to aria-describedby", () => {
    render(ui());
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).toHaveAccessibleDescription("We never share it.");
  });

  it("focuses the control when the label is clicked", async () => {
    const user = userEvent.setup();
    render(ui());
    await user.click(screen.getByText("Email"));
    expect(screen.getByRole("textbox")).toHaveFocus();
  });

  it("surfaces errors with role alert and aria-invalid", () => {
    render(ui(true));
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).toBeInvalid();
    expect(screen.getByRole("alert")).toHaveTextContent("Email is required.");
    expect(input).toHaveAccessibleDescription("We never share it. Email is required.");
  });

  it("renders FieldError from an errors array, de-duplicated", () => {
    const { rerender } = render(<FieldError errors={[{ message: "Bad" }, { message: "Bad" }]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/^Bad$/);
    rerender(<FieldError errors={[{ message: "A" }, { message: "B" }]} />);
    expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual(["A", "B"]);
    rerender(<FieldError errors={[]} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders separator and title parts", () => {
    const { container } = render(
      <>
        <FieldTitle>Title</FieldTitle>
        <FieldSeparator>or</FieldSeparator>
      </>
    );
    expect(container.querySelector("[data-slot=field-separator]")).toHaveAttribute("data-content", "true");
    expect(container.querySelector("[data-slot=field-separator-content]")).toHaveTextContent("or");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui(true));
    await expectNoAxeViolations(container);
  });
});
