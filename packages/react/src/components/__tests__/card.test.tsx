import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card";

const ui = (
  <Card className="custom">
    <CardHeader>
      <CardTitle>Title</CardTitle>
      <CardDescription>Description</CardDescription>
      <CardAction>
        <button>Edit</button>
      </CardAction>
    </CardHeader>
    <CardContent>Body</CardContent>
    <CardFooter>Footer</CardFooter>
  </Card>
);

describe("Card", () => {
  it("renders every part with its data-slot", () => {
    const { container } = render(ui);
    for (const slot of ["card", "card-header", "card-title", "card-description", "card-action", "card-content", "card-footer"]) {
      expect(container.querySelector(`[data-slot=${slot}]`), slot).toBeInTheDocument();
    }
  });

  it("merges className and defaults size", () => {
    const { container } = render(ui);
    const card = container.querySelector("[data-slot=card]");
    expect(card).toHaveClass("custom");
    expect(card).toHaveAttribute("data-size", "default");
  });

  it("supports the sm size", () => {
    const { container } = render(<Card size="sm" />);
    expect(container.querySelector("[data-slot=card]")).toHaveAttribute("data-size", "sm");
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
