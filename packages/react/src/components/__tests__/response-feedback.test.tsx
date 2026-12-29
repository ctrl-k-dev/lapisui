import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ResponseFeedback } from "@ctrl-k/lapis-react/components/response-feedback";
import { expectNoAxeViolations } from "./axe";

describe("ResponseFeedback", () => {
  it("renders a labelled pair of toggles with aria-pressed", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<ResponseFeedback onValueChange={onValueChange} />);
    expect(screen.getByRole("group", { name: "Rate this response" })).toBeInTheDocument();
    const up = screen.getByRole("button", { name: "Good response" });
    const down = screen.getByRole("button", { name: "Bad response" });
    expect(up).toHaveAttribute("aria-pressed", "false");
    await user.click(up);
    expect(up).toHaveAttribute("aria-pressed", "true");
    expect(down).toHaveAttribute("aria-pressed", "false");
    expect(onValueChange).toHaveBeenLastCalledWith("up");
    expect(screen.getByRole("status")).toHaveTextContent("Thanks for the feedback.");
    await user.click(up);
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  it("thumbs down shows a reason select and submits it", async () => {
    const user = userEvent.setup();
    const onReasonSubmit = vi.fn();
    render(<ResponseFeedback onReasonSubmit={onReasonSubmit} />);
    await user.click(screen.getByRole("button", { name: "Bad response" }));
    const send = screen.getByRole("button", { name: "Send feedback" });
    expect(send).toBeDisabled();
    await user.click(screen.getByRole("combobox", { name: "What was wrong?" }));
    await user.click(await screen.findByRole("option", { name: "Incomplete" }));
    await waitFor(() => expect(send).toBeEnabled());
    await user.click(send);
    expect(onReasonSubmit).toHaveBeenCalledWith({ value: "down", reason: "incomplete" });
    expect(screen.queryByRole("button", { name: "Send feedback" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Thanks for the feedback.");
    // The form is gone: focus goes back to the thumb that opened it.
    expect(screen.getByRole("button", { name: "Bad response" })).toHaveFocus();
  });

  it("skips the follow-up when reasons is empty and honours controlled value", () => {
    render(<ResponseFeedback value="down" reasons={[]} />);
    expect(screen.getByRole("button", { name: "Bad response" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("has no axe violations with the follow-up open", async () => {
    const { container } = render(<ResponseFeedback defaultValue="down" />);
    await expectNoAxeViolations(container);
  });
});
