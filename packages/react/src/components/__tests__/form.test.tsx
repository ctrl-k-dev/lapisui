import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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

/** A form whose server check fails: sync schema, then an async submit error. */
function ServerForm({
  error = { form: "Wrong password." },
  onAttempt,
  disableWhenInvalid,
}: {
  error?: { form?: string; fields?: { email: string } };
  onAttempt?: () => void;
  disableWhenInvalid?: boolean;
}) {
  const form = useForm({
    defaultValues: { email: "" },
    validators: {
      onSubmit: z.object({ email: z.email("Enter a valid email address.") }),
      onSubmitAsync: async () => {
        onAttempt?.();
        return { form: error.form, fields: error.fields ?? {} };
      },
    },
  });
  return (
    <form.AppForm>
      <form.Form aria-label="Sign in">
        <form.FormErrors />
        <form.AppField name="email" children={(f) => <f.TextField label="Email" />} />
        <form.SubmitButton disableWhenInvalid={disableWhenInvalid}>Sign in</form.SubmitButton>
      </form.Form>
    </form.AppForm>
  );
}

function PendingForm({ onSubmit, pendingLabel }: { onSubmit: () => Promise<void>; pendingLabel?: string }) {
  const form = useForm({ defaultValues: { name: "" }, onSubmit });
  return (
    <form.AppForm>
      <form.Form aria-label="Profile">
        <form.AppField name="name" children={(f) => <f.TextField label="Name" />} />
        <form.SubmitButton pendingLabel={pendingLabel}>Save</form.SubmitButton>
      </form.Form>
    </form.AppForm>
  );
}

function SeatsForm() {
  const form = useForm({
    defaultValues: { seats: 1 },
    validators: { onSubmit: z.object({ seats: z.number().min(3, "Choose at least 3 seats.") }) },
  });
  return (
    <form.AppForm>
      <form.Form aria-label="Seats">
        <form.AppField name="seats" children={(f) => <f.SliderField label="Seats" description="Billed per seat." />} />
        <form.SubmitButton>Save</form.SubmitButton>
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

  it("keeps a form-level submit error when Enter submits and focus moves to the summary", async () => {
    const user = userEvent.setup();
    const attempts = vi.fn();
    render(<ServerForm onAttempt={attempts} />);
    const email = screen.getByRole("textbox", { name: "Email" });
    await user.type(email, "ada@example.com{Enter}");
    const summary = await screen.findByRole("alert");
    await waitFor(() => expect(summary).toHaveFocus());
    expect(summary).toHaveTextContent("Wrong password.");

    // Passing through a field without a change keeps it.
    await user.click(email);
    await user.tab();
    expect(screen.getByText("Wrong password.")).toBeInTheDocument();

    // It doesn't block submitting again, and a change clears it.
    await user.type(email, "{Enter}");
    await waitFor(() => expect(attempts).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveFocus());
    await user.type(email, "x");
    expect(screen.queryByText("Wrong password.")).not.toBeInTheDocument();
  });

  it("keeps a server error on a field through blur, until it changes", async () => {
    const user = userEvent.setup();
    render(<ServerForm error={{ fields: { email: "Already registered." } }} />);
    const email = screen.getByRole("textbox", { name: "Email" });
    await user.type(email, "ada@example.com{Enter}");
    await screen.findByText("Already registered.");
    await user.tab();
    expect(email).toHaveAccessibleDescription("Already registered.");
    await user.type(email, "x");
    expect(screen.queryByText("Already registered.")).not.toBeInTheDocument();
  });

  it("allows a retry after a form-level error with disableWhenInvalid", async () => {
    const user = userEvent.setup();
    render(<ServerForm disableWhenInvalid />);
    await user.type(screen.getByRole("textbox", { name: "Email" }), "ada@example.com{Enter}");
    await screen.findByText("Wrong password.");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("keeps focus, announces pendingLabel and blocks double submits while submitting", async () => {
    const user = userEvent.setup();
    let finish = () => {};
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { container } = render(<PendingForm onSubmit={onSubmit} pendingLabel="Saving…" />);
    const status = container.querySelector("[data-slot=submit-status]");
    expect(status).toHaveAttribute("role", "status");
    expect(status).toBeEmptyDOMElement();
    const button = screen.getByRole("button", { name: "Save" });
    await user.click(button);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute("disabled");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(container.querySelector("[data-slot=submit-status]")).toBe(status);
    expect(status).toHaveTextContent("Saving…");

    await user.click(button);
    await user.keyboard("{Enter}");
    await user.type(screen.getByRole("textbox", { name: "Name" }), "{Enter}");
    fireEvent.submit(screen.getByRole("form"));
    finish();
    await waitFor(() => expect(button).not.toHaveAttribute("aria-disabled"));
    expect(status).toBeEmptyDOMElement();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("announces a default when there is no pendingLabel", async () => {
    const user = userEvent.setup();
    render(<PendingForm onSubmit={() => new Promise(() => {})} />);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Submitting…"));
    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("aria-disabled", "true");
  });

  it("puts SliderField errors and descriptions on the range input", async () => {
    const user = userEvent.setup();
    const { container } = render(<SeatsForm />);
    // Base UI hides thumbs until layout is measured, which jsdom never does.
    const input = screen.getByRole("slider", { hidden: true });
    expect(input).not.toHaveAttribute("aria-invalid");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
    expect(input).toHaveAccessibleDescription("Billed per seat. Choose at least 3 seats.");
    expect(container.querySelector("[data-slot=slider]")).not.toHaveAttribute("aria-invalid");
    input.focus();
    await user.keyboard("{End}");
    await waitFor(() => expect(input).not.toHaveAttribute("aria-invalid"));
    expect(input).toHaveAccessibleDescription("Billed per seat.");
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
