import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ButtonGroup } from "@ctrl-k/lapis-react/components/button-group";
import { CopyButton } from "@ctrl-k/lapis-react/components/copy-button";
import { expectNoAxeViolations } from "./axe";
import { removeClipboard, stubClipboard } from "./clipboard";

const SECRET = "tok_secret_123";
const status = () => screen.getByRole("status");
const getTip = () => document.querySelector<HTMLElement>("[data-slot=tooltip-content]");
const press = (name: string) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("CopyButton", () => {
  it("copies with the keyboard, announces it and keeps its name", async () => {
    const user = userEvent.setup();
    const writeText = stubClipboard();
    const { container } = render(<CopyButton value={SECRET} label="Copy token" />);
    const button = screen.getByRole("button", { name: "Copy token" });
    expect(button).toHaveAttribute("data-status", "idle");
    expect(status()).toBeEmptyDOMElement();
    await user.tab();
    await user.keyboard("{Enter}");
    expect(writeText).toHaveBeenCalledExactlyOnceWith(SECRET);
    await waitFor(() => expect(status()).toHaveTextContent(/^Copied$/));
    expect(button).toHaveAccessibleName("Copy token");
    expect(button).toHaveAttribute("data-status", "copied");
    expect(button).toHaveFocus();
    expect(container.innerHTML).not.toContain(SECRET);
    await expectNoAxeViolations(container);
  });

  it("keeps the tooltip open on click to show the result", async () => {
    const user = userEvent.setup();
    stubClipboard();
    render(<CopyButton value="a" label="Copy link" />);
    const button = screen.getByRole("button", { name: "Copy link" });
    await user.hover(button);
    await waitFor(() => expect(getTip()).toHaveTextContent("Copy link"));
    await user.click(button);
    await waitFor(() => expect(getTip()).toHaveTextContent("Copied"));
  });

  it.each([
    ["the browser refuses", () => void stubClipboard(() => Promise.reject(new Error(SECRET)))],
    ["there is no clipboard", removeClipboard],
  ])("says so when %s", async (_name, stub) => {
    stub();
    const error = vi.spyOn(console, "error");
    const { container } = render(<CopyButton value={SECRET} label="Copy token" errorLabel="Copying failed" />);
    await press("Copy token");
    expect(status()).toHaveTextContent(/^Copying failed$/);
    const button = screen.getByRole("button", { name: "Copy token" });
    expect(button).toHaveAttribute("data-status", "error");
    expect(button.querySelector(".lucide-check")).toBeNull();
    expect(error).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
  });

  it("announces the same result again on a second press", async () => {
    vi.useFakeTimers();
    stubClipboard();
    render(<CopyButton value="a" label="Copy" />);
    await press("Copy");
    const first = status().firstElementChild;
    await act(() => vi.advanceTimersByTimeAsync(1500));
    await press("Copy");
    expect(status()).toHaveTextContent("Copied");
    expect(status().firstElementChild).not.toBe(first);
    await act(() => vi.advanceTimersByTimeAsync(1999));
    expect(status()).toHaveTextContent("Copied");
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(status()).toBeEmptyDOMElement();
  });

  it("with text, is named by it before and after, and has no tooltip", async () => {
    stubClipboard();
    const { container } = render(<CopyButton value="a">Copy path</CopyButton>);
    const button = screen.getByRole("button", { name: "Copy path" });
    await press("Copy path");
    expect(button).toHaveAccessibleName("Copy path");
    expect(screen.getByText("Copied", { selector: "button *" })).toHaveAttribute("aria-hidden", "true");
    await userEvent.hover(button);
    expect(button).not.toHaveAttribute("title");
    expect(getTip()).toBeNull();
    await expectNoAxeViolations(container);

    stubClipboard(() => Promise.reject(new Error()));
    await press("Copy path");
    expect(button).toHaveAccessibleName("Copy path");
    expect(screen.getByText("Couldn't copy", { selector: "button *" })).toHaveAttribute("aria-hidden", "true");
  });

  it("shows its own icon until it is copied", async () => {
    stubClipboard();
    render(<CopyButton value="a" label="Copy link" icon={<svg data-testid="link" />} />);
    expect(screen.getByTestId("link")).toBeInTheDocument();
    await press("Copy link");
    expect(screen.queryByTestId("link")).not.toBeInTheDocument();
  });

  it("onClick runs first and can stop the copy", async () => {
    const writeText = stubClipboard();
    const onClick = vi.fn((event: { preventDefault: () => void }) => {
      expect(writeText).not.toHaveBeenCalled();
      event.preventDefault();
    });
    render(<CopyButton value="a" label="Copy" onClick={onClick} />);
    await press("Copy");
    expect(onClick).toHaveBeenCalledOnce();
    expect(writeText).not.toHaveBeenCalled();
    expect(status()).toBeEmptyDOMElement();
  });

  it("does nothing while disabled", async () => {
    const writeText = stubClipboard();
    render(<CopyButton value="a" label="Copy" disabled />);
    await press("Copy");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("is the last segment of a ButtonGroup, despite the status after it", () => {
    const { container } = render(
      <ButtonGroup>
        <CopyButton value="a" label="Copy" variant="outline" />
      </ButtonGroup>
    );
    const last = container.querySelector("[data-slot=button-group] > [data-slot]:not(:has(~ [data-slot]))");
    expect(last).toBe(screen.getByRole("button"));
  });

  it("requires a name", () => {
    // @ts-expect-error without text, `label` is required
    void (<CopyButton value="a" />);
  });
});
