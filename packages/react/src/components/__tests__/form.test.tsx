import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { normalizeErrors, useForm } from "@ctrl-k/lapis-react/components/form";
import { expectNoAxeViolations } from "./axe";

const schema = z.object({
  email: z.email("Enter a valid email address."),
  bio: z.string(),
  plan: z.string().min(1, "Choose a plan."),
  terms: z.boolean().refine((v) => v, "Accept the terms to continue."),
  newsletter: z.boolean(),
});

type Values = z.infer<typeof schema>;

function SignUp({
  onSubmit = () => {},
  validateOn = "onSubmit",
  disableWhenInvalid = false,
  serverError,
}: {
  onSubmit?: (values: Values) => void;
  validateOn?: "onChange" | "onBlur" | "onSubmit";
  disableWhenInvalid?: boolean;
  serverError?: string;
}) {
  const form = useForm({
    defaultValues: { email: "", bio: "", plan: "", terms: false, newsletter: false } as Values,
    validators: {
      [validateOn]: schema,
      ...(serverError ? { onSubmitAsync: async () => ({ form: serverError, fields: {} }) } : {}),
    },
    onSubmit: ({ value }) => onSubmit(value),
  });
  return (
    <form.AppForm>
      <form.Form aria-label="Sign up">
        <form.FormErrors />
        <form.AppField name="email" children={(f) => <f.TextField label="Email" type="email" description="We never share it." />} />
        <form.AppField name="bio" children={(f) => <f.TextareaField label="Bio" />} />
        <form.AppField
          name="plan"
          children={(f) => (
            <f.RadioGroupField
              label="Plan"
              options={[
                { value: "free", label: "Free" },
                { value: "pro", label: "Pro" },
              ]}
            />
          )}
        />
        <form.AppField name="terms" children={(f) => <f.CheckboxField label="I accept the terms" />} />
        <form.AppField name="newsletter" children={(f) => <f.SwitchField label="Newsletter" />} />
        <form.SubmitButton disableWhenInvalid={disableWhenInvalid}>Create account</form.SubmitButton>
      </form.Form>
    </form.AppForm>
  );
}

describe("Form", () => {
  it("renders labelled fields inside a noValidate form", () => {
    const { container } = render(<SignUp />);
    expect(container.querySelector("form")).toHaveAttribute("novalidate");
    expect(container.querySelector("form > [data-slot=field-group]")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Email" })).toHaveAccessibleDescription("We never share it.");
    expect(screen.getByRole("textbox", { name: "Bio" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Plan" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "I accept the terms" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Newsletter" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toHaveAttribute("type", "submit");
  });

  it("shows errors on blur with aria-invalid, data-invalid and aria-describedby", async () => {
    const user = userEvent.setup();
    render(<SignUp validateOn="onBlur" />);
    const email = screen.getByRole("textbox", { name: "Email" });
    await user.type(email, "nope");
    await user.tab();
    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));
    expect(email.closest("[data-slot=field]")).toHaveAttribute("data-invalid", "true");
    expect(email).toHaveAccessibleDescription("We never share it. Enter a valid email address.");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
  });

  it("validates everything on submit and focuses the first invalid field", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SignUp onSubmit={onSubmit} />);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    const email = screen.getByRole("textbox", { name: "Email" });
    await waitFor(() => expect(email).toHaveFocus());
    expect(email).toBeInvalid();
    expect(screen.getByText("Choose a plan.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "I accept the terms" })).toHaveAttribute("aria-invalid", "true");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps an onSubmit schema error through blur until the value is valid", async () => {
    const user = userEvent.setup();
    render(<SignUp />);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    const email = screen.getByRole("textbox", { name: "Email" });
    await waitFor(() => expect(email).toHaveFocus());
    expect(email).toHaveAttribute("aria-invalid", "true");

    // Blur without fixing it: TanStack alone would clear the submit error here.
    await user.tab();
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();

    // Still invalid after a change and blur.
    await user.type(email, "ada");
    await user.tab();
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();

    // Valid: the error clears; other fields keep theirs.
    await user.type(email, "@example.com");
    await waitFor(() => expect(email).not.toHaveAttribute("aria-invalid"));
    expect(screen.queryByText("Enter a valid email address.")).not.toBeInTheDocument();
    expect(screen.getByText("Choose a plan.")).toBeInTheDocument();

    // Back to invalid after the submit attempt: the error returns.
    await user.clear(email);
    await waitFor(() => expect(email).toHaveAttribute("aria-invalid", "true"));
  });

  it("does not revalidate before the first submit attempt", async () => {
    const user = userEvent.setup();
    render(<SignUp />);
    const email = screen.getByRole("textbox", { name: "Email" });
    await user.type(email, "nope");
    await user.tab();
    expect(email).not.toHaveAttribute("aria-invalid");
  });

  it("passes typed values to onSubmit", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SignUp onSubmit={onSubmit} />);
    await user.type(screen.getByRole("textbox", { name: "Email" }), "ada@example.com");
    await user.type(screen.getByRole("textbox", { name: "Bio" }), "Hi");
    await user.click(screen.getByRole("radio", { name: "Pro" }));
    await user.click(screen.getByRole("checkbox", { name: "I accept the terms" }));
    await user.click(screen.getByRole("switch", { name: "Newsletter" }));
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        email: "ada@example.com",
        bio: "Hi",
        plan: "pro",
        terms: true,
        newsletter: true,
      })
    );
  });

  it("disables submit while invalid when configured, with a visible hint", async () => {
    const user = userEvent.setup();
    render(<SignUp validateOn="onChange" disableWhenInvalid />);
    const button = screen.getByRole("button", { name: "Create account" });
    expect(button).toBeEnabled();
    await user.type(screen.getByRole("textbox", { name: "Email" }), "x");
    await waitFor(() => expect(button).toBeDisabled());
    expect(button).toHaveAccessibleDescription("Complete the required fields to continue.");
  });

  it("announces form-level errors in a live region", async () => {
    const user = userEvent.setup();
    const { container } = render(<SignUp serverError="Server unavailable." />);
    const region = container.querySelector("[data-slot=form-errors]");
    expect(region).toHaveAttribute("aria-live", "assertive");
    await user.type(screen.getByRole("textbox", { name: "Email" }), "ada@example.com");
    await user.click(screen.getByRole("radio", { name: "Free" }));
    await user.click(screen.getByRole("checkbox", { name: "I accept the terms" }));
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(region).toHaveTextContent("Server unavailable."));
  });

  it("normalizes string and issue errors", () => {
    expect(normalizeErrors(["A", { message: "B" }, { message: "A" }, undefined, { email: [] }, { form: "C" }])).toEqual([
      { message: "A" },
      { message: "B" },
      { message: "C" },
    ]);
  });

  it("has no axe violations, including the invalid state", async () => {
    const user = userEvent.setup();
    const { container } = render(<SignUp />);
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Email" })).toBeInvalid());
    await expectNoAxeViolations(container);
  });
});
