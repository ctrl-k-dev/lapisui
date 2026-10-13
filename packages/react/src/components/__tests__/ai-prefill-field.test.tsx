import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AiPrefill, AiPrefillField } from "@ctrl-k/lapis-react/components/ai-prefill-field";
import { useForm } from "@ctrl-k/lapis-react/components/form";
import { expectNoAxeViolations } from "./axe";

function Company({ onVerifiedChange }: { onVerifiedChange?: (v: boolean) => void }) {
  const form = useForm({ defaultValues: { company: "Acme Ltd" } });
  return (
    <form.AppForm>
      <form.Form aria-label="Details">
        <form.AppField
          name="company"
          children={(field) => (
            <AiPrefillField
              label="Company name"
              aiValue="Acme Ltd"
              confidence="low"
              guidance="Read from the uploaded invoice. Check the spelling."
              onVerifiedChange={onVerifiedChange}
            >
              <field.TextField label="Company name" />
            </AiPrefillField>
          )}
        />
      </form.Form>
    </form.AppForm>
  );
}

describe("AiPrefillField", () => {
  it("marks an AI value as suggested with confidence in text", () => {
    const { container } = render(<Company />);
    const wrapper = container.querySelector("[data-slot=ai-prefill]")!;
    expect(wrapper).toHaveAttribute("data-state", "suggested");
    expect(wrapper).toHaveAttribute("data-ai-generated", "true");
    expect(wrapper).toHaveTextContent("Suggested by AI");
    expect(wrapper).toHaveTextContent("Low confidence");
    expect(wrapper).toHaveTextContent("Check the spelling");
  });

  it("Confirm marks it checked", async () => {
    const user = userEvent.setup();
    const onVerifiedChange = vi.fn();
    const { container } = render(<Company onVerifiedChange={onVerifiedChange} />);
    await user.click(screen.getByRole("button", { name: "Confirm Company name" }));
    expect(onVerifiedChange).toHaveBeenCalledWith(true);
    expect(container.querySelector("[data-slot=ai-prefill]")).toHaveAttribute("data-state", "verified");
    expect(screen.queryByRole("button", { name: /Confirm/ })).not.toBeInTheDocument();
  });

  it("editing switches to a named Revert that restores the AI value", async () => {
    const user = userEvent.setup();
    const { container } = render(<Company />);
    const input = screen.getByRole("textbox", { name: "Company name" });
    await user.clear(input);
    await user.type(input, "Acme Limited");
    const wrapper = container.querySelector("[data-slot=ai-prefill]")!;
    expect(wrapper).toHaveAttribute("data-state", "edited");
    expect(wrapper).not.toHaveAttribute("data-ai-generated");
    expect(wrapper).toHaveTextContent("Edited by you");
    await user.click(screen.getByRole("button", { name: "Revert Company name to AI suggestion" }));
    expect(input).toHaveValue("Acme Ltd");
    expect(wrapper).toHaveAttribute("data-state", "suggested");
  });

  it("AiPrefill works without a form", async () => {
    const user = userEvent.setup();
    const onRevert = vi.fn();
    render(
      <AiPrefill label="Title" state="edited" onRevert={onRevert}>
        <input aria-label="Title" />
      </AiPrefill>
    );
    await user.click(screen.getByRole("button", { name: "Revert Title to AI suggestion" }));
    expect(onRevert).toHaveBeenCalled();
  });

  it("has no axe violations", async () => {
    const { container } = render(<Company />);
    await expectNoAxeViolations(container);
  });
});
