import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert";

describe("Alert", () => {
  it("renders role alert with data-slots on every part", () => {
    const { container } = render(
      <Alert className="custom">
        <AlertTitle>Heads up</AlertTitle>
        <AlertDescription>Something happened.</AlertDescription>
        <AlertAction>
          <button>Undo</button>
        </AlertAction>
      </Alert>
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveAttribute("data-slot", "alert");
    expect(alert).toHaveClass("custom");
    expect(container.querySelector("[data-slot=alert-title]")).toHaveTextContent("Heads up");
    expect(container.querySelector("[data-slot=alert-description]")).toHaveTextContent("Something happened.");
    expect(container.querySelector("[data-slot=alert-action]")).toBeInTheDocument();
  });

  it("includes its content in the alert's text", () => {
    render(
      <Alert>
        <AlertTitle>Heads up</AlertTitle>
        <AlertDescription>Something happened.</AlertDescription>
      </Alert>
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Heads upSomething happened.");
  });

  it("applies different classes for the destructive variant", () => {
    render(
      <>
        <Alert data-testid="a">x</Alert>
        <Alert variant="destructive" data-testid="b">
          y
        </Alert>
      </>
    );
    expect(screen.getByTestId("a").className).not.toBe(screen.getByTestId("b").className);
  });

  it("keeps action buttons focusable", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Alert>
        <AlertAction>
          <button onClick={onClick}>Undo</button>
        </AlertAction>
      </Alert>
    );
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(onClick).toHaveBeenCalled();
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <Alert>
        <AlertTitle>Heads up</AlertTitle>
        <AlertDescription>Something happened.</AlertDescription>
      </Alert>
    );
    await expectNoAxeViolations(container);
  });
});
