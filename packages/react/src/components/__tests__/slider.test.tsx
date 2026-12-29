import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Slider } from "@ctrl-k/lapis-react/components/slider";

// Base UI hides thumbs (visibility: hidden) until layout is measured, which jsdom never does,
// so slider queries pass `hidden: true` and names are asserted via aria-label.
describe("Slider", () => {
  it("renders a labelled slider with value attributes and data-slots", () => {
    const { container } = render(<Slider aria-label="Volume" defaultValue={30} className="custom" />);
    const thumb = screen.getByRole("slider", { hidden: true });
    expect(thumb).toHaveAttribute("aria-label", "Volume");
    expect(thumb).toHaveAttribute("aria-valuenow", "30");
    expect(thumb).toHaveAttribute("min", "0");
    expect(thumb).toHaveAttribute("max", "100");
    expect(container.querySelector("[data-slot=slider]")).toHaveClass("custom");
    expect(container.querySelector("[data-slot=slider-track]")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=slider-range]")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=slider-thumb]")).toBeInTheDocument();
  });

  it("labels range thumbs Minimum and Maximum", () => {
    render(<Slider aria-label="Price" defaultValue={[20, 80]} />);
    const [min, max] = screen.getAllByRole("slider", { hidden: true });
    expect(min).toHaveAttribute("aria-label", "Price minimum");
    expect(min).toHaveAttribute("aria-valuenow", "20");
    expect(max).toHaveAttribute("aria-label", "Price maximum");
    expect(max).toHaveAttribute("aria-valuenow", "80");
  });

  it("changes value with arrow keys, Home and End", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Slider aria-label="Volume" defaultValue={50} onValueChange={onValueChange} />);
    const thumb = screen.getByRole("slider", { hidden: true });
    thumb.focus();
    expect(thumb).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(thumb).toHaveAttribute("aria-valuenow", "51");
    expect(onValueChange).toHaveBeenCalledWith(51, expect.anything());
    await user.keyboard("{Home}");
    expect(thumb).toHaveAttribute("aria-valuenow", "0");
    await user.keyboard("{End}");
    expect(thumb).toHaveAttribute("aria-valuenow", "100");
  });

  it("keeps a controlled value", async () => {
    const user = userEvent.setup();
    render(<Slider aria-label="Volume" value={10} onValueChange={() => {}} />);
    screen.getByRole("slider", { hidden: true }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("slider", { hidden: true })).toHaveAttribute("aria-valuenow", "10");
  });

  it("is not changeable when disabled", async () => {
    const user = userEvent.setup();
    render(<Slider aria-label="Volume" defaultValue={50} disabled />);
    const thumb = screen.getByRole("slider", { hidden: true });
    expect(thumb).toBeDisabled();
    await user.keyboard("{ArrowRight}");
    expect(thumb).toHaveAttribute("aria-valuenow", "50");
  });

  it("supports a custom aria-valuetext", () => {
    render(<Slider aria-label="Volume" defaultValue={40} getAriaValueText={(f, v) => `${v} percent`} />);
    expect(screen.getByRole("slider", { hidden: true })).toHaveAttribute("aria-valuetext", "40 percent");
  });

  it("puts aria-invalid and aria-describedby on every input and clears them", () => {
    const ui = (invalid: boolean) => (
      <>
        <Slider
          aria-label="Price"
          defaultValue={[20, 80]}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? "error" : undefined}
        />
        <p id="error">Too wide.</p>
      </>
    );
    const { container, rerender } = render(ui(true));
    for (const input of screen.getAllByRole("slider", { hidden: true })) {
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAttribute("aria-describedby", "error");
    }
    expect(container.querySelector("[data-slot=slider]")).not.toHaveAttribute("aria-invalid");
    rerender(ui(false));
    for (const input of screen.getAllByRole("slider", { hidden: true })) {
      expect(input).not.toHaveAttribute("aria-invalid");
      expect(input).not.toHaveAttribute("aria-describedby");
    }
  });

  it("has no axe violations", async () => {
    const { container } = render(<Slider aria-label="Volume" defaultValue={[20, 80]} />);
    await expectNoAxeViolations(container);
  });
});
