import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { useForm } from "@ctrl-k/lapis-react/components/form";
import { QuestionnaireForm, type QuestionnaireStep } from "@ctrl-k/lapis-react/components/questionnaire-form";
import { expectNoAxeViolations } from "./axe";

type Values = { kind: string; company: string; name: string };

const required = (label: string) => ({
  onChange: ({ value }: { value: string }) => (value ? undefined : `Enter ${label}.`),
});

function Intake({
  onSubmit = () => {},
  onAutosave,
  oneAtATime = true,
  success,
}: {
  onSubmit?: (v: Values) => void | Promise<void>;
  success?: ReactNode;
  onAutosave?: (v: Values, step: string) => void;
  oneAtATime?: boolean;
}) {
  const form = useForm({
    defaultValues: { kind: "", company: "", name: "" } as Values,
    onSubmit: ({ value }) => onSubmit(value),
  });
  const steps: QuestionnaireStep<Values>[] = [
    {
      id: "kind",
      title: "Who is this for?",
      fields: ["kind"],
      render: () => (
        <form.AppField
          name="kind"
          validators={required("who this is for")}
          children={(f) => (
            <f.RadioGroupField
              label="Who is this for?"
              options={[
                { value: "personal", label: "Me" },
                { value: "business", label: "My business" },
              ]}
            />
          )}
        />
      ),
      review: [{ name: "kind", label: "Who is this for?" }],
    },
    {
      id: "company",
      title: "What is your company called?",
      fields: ["company"],
      when: (v) => v.kind === "business",
      render: () => (
        <form.AppField name="company" validators={required("a company name")} children={(f) => <f.TextField label="Company name" />} />
      ),
      review: [{ name: "company", label: "Company name" }],
    },
    {
      id: "name",
      title: "What is your name?",
      fields: [],
      render: () => <form.AppField name="name" children={(f) => <f.TextField label="Your name" />} />,
      review: [{ name: "name", label: "Your name" }],
    },
  ];
  return <QuestionnaireForm form={form} steps={steps} title="Account setup" oneAtATime={oneAtATime} onAutosave={onAutosave} submitLabel="Create account" success={success} />;
}

describe("QuestionnaireForm", () => {
  it("shows one step at a time with progress text", () => {
    render(<Intake />);
    expect(screen.getByRole("heading", { level: 3, name: "Who is this for?" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Questionnaire progress" })).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  });

  it("blocks Continue on invalid input and focuses the field", async () => {
    const user = userEvent.setup();
    render(<Intake />);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Enter who this is for.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("radio", { name: "Me" })).toHaveFocus());
  });

  it("branches with `when`, autosaves, focuses headings, reviews and submits", async () => {
    const user = userEvent.setup();
    const onAutosave = vi.fn();
    const onSubmit = vi.fn();
    render(<Intake onAutosave={onAutosave} onSubmit={onSubmit} />);
    await user.click(screen.getByRole("radio", { name: "My business" }));
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const heading = await screen.findByRole("heading", { name: "What is your company called?" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(onAutosave).toHaveBeenCalledWith(expect.objectContaining({ kind: "business" }), "kind");
    await user.type(screen.getByRole("textbox", { name: "Company name" }), "Acme{Enter}");
    await screen.findByRole("heading", { name: "What is your name?" });
    await user.click(screen.getByRole("button", { name: "Continue" }));
    const review = await screen.findByRole("heading", { name: "Check your answers" });
    await waitFor(() => expect(review).toHaveFocus());
    expect(screen.getByText("Acme")).toBeInTheDocument();
    expect(screen.getByText("Not provided")).toBeInTheDocument();

    // Change returns to the review page afterwards.
    await user.click(screen.getByRole("button", { name: "Change Company name" }));
    const company = await screen.findByRole("textbox", { name: "Company name" });
    await user.type(company, " Ltd");
    await user.click(screen.getByRole("button", { name: "Save and return to review" }));
    await screen.findByRole("heading", { name: "Check your answers" });
    expect(screen.getByText("Acme Ltd")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ kind: "business", company: "Acme Ltd", name: "" }));
  });

  it("keeps focus and blocks double submits while submitting, then focuses the success content", async () => {
    const user = userEvent.setup();
    let finish = () => {};
    const onSubmit = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { container } = render(<Intake onSubmit={onSubmit} success={<p>All set.</p>} />);
    await user.click(screen.getByRole("radio", { name: "Me" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "What is your name?" });
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await screen.findByRole("heading", { name: "Check your answers" });

    const status = screen.getByRole("status");
    const button = screen.getByRole("button", { name: "Create account" });
    await user.click(button);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(button).toHaveFocus();
    expect(button).not.toHaveAttribute("disabled");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(status).toHaveTextContent("Submitting…");
    await user.click(button);
    fireEvent.submit(container.querySelector("form")!);

    finish();
    await screen.findByText("All set.");
    expect(container.querySelector("[data-slot=questionnaire-form]")).toHaveFocus();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("skips hidden branches", async () => {
    const user = userEvent.setup();
    render(<Intake />);
    await user.click(screen.getByRole("radio", { name: "Me" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("heading", { name: "What is your name?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("heading", { name: "Who is this for?" })).toBeInTheDocument();
  });

  it("can show all steps on one page", () => {
    render(<Intake oneAtATime={false} />);
    expect(screen.getByRole("heading", { name: "Who is this for?" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What is your name?" })).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(<Intake />);
    await expectNoAxeViolations(container);
  });
});
