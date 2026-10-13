import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty";

const ui = (
  <Empty className="custom">
    <EmptyHeader>
      <EmptyMedia variant="icon">
        <svg aria-hidden="true" />
      </EmptyMedia>
      <EmptyTitle>No results</EmptyTitle>
      <EmptyDescription>Try another search.</EmptyDescription>
    </EmptyHeader>
    <EmptyContent>
      <button>Reset</button>
    </EmptyContent>
  </Empty>
);

describe("Empty", () => {
  it("renders every part with its data-slot", () => {
    const { container } = render(ui);
    expect(container.querySelector("[data-slot=empty]")).toHaveClass("custom");
    expect(container.querySelector("[data-slot=empty-header]")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=empty-icon]")).toHaveAttribute("data-variant", "icon");
    expect(container.querySelector("[data-slot=empty-title]")).toHaveTextContent("No results");
    expect(container.querySelector("[data-slot=empty-description]")).toHaveTextContent("Try another search.");
    expect(container.querySelector("[data-slot=empty-content]")).toBeInTheDocument();
  });

  it("defaults the media variant", () => {
    const { container } = render(<EmptyMedia>x</EmptyMedia>);
    expect(container.querySelector("[data-slot=empty-icon]")).toHaveAttribute("data-variant", "default");
  });

  it("keeps actions interactive", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Empty>
        <EmptyContent>
          <button onClick={onClick}>Reset</button>
        </EmptyContent>
      </Empty>
    );
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(onClick).toHaveBeenCalled();
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
