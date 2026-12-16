import { act, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Timestamp, TimestampProvider } from "@ctrl-k/lapis-react/components/timestamp";

const AT = "2026-12-15T09:41:00.000Z";
const at = Date.parse(AT);
const S = 1000;
const M = 60 * S;
const H = 60 * M;
const D = 24 * H;

/** Intl puts a narrow no-break space before AM/PM in some engines. */
const text = (el: HTMLElement) => (el.textContent ?? "").replace(/\s/g, " ");

function shown(ui: React.ReactElement) {
  const { container } = render(ui);
  return text(container.querySelector("time")!);
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Timestamp", () => {
  it("renders a <time> with an ISO dateTime", () => {
    render(<Timestamp date={new Date(at)} locale="en-US" />);
    const time = document.querySelector("time")!;
    expect(time).toHaveAttribute("dateTime", AT);
    expect(time).toHaveAttribute("data-slot", "timestamp");
  });

  it("formats absolute times with Intl.DateTimeFormat options", () => {
    const utc = { timeZone: "UTC" } as const;
    expect(shown(<Timestamp date={AT} locale="en-US" options={{ ...utc, dateStyle: "medium", timeStyle: "short" }} />)).toBe(
      "Dec 15, 2026, 9:41 AM"
    );
    expect(shown(<Timestamp date={AT} locale="en-US" options={{ ...utc, dateStyle: "long" }} />)).toBe("December 15, 2026");
    expect(shown(<Timestamp date={AT} locale="de-DE" options={{ ...utc, dateStyle: "medium", timeStyle: "short" }} />)).toBe(
      "15.12.2026, 09:41"
    );
  });

  it.each([
    [10 * S, "10 seconds ago"],
    [5 * M, "5 minutes ago"],
    [5 * H, "5 hours ago"],
    [D, "yesterday"],
    [3 * D, "3 days ago"],
    [40 * D, "last month"],
    [400 * D, "last year"],
    [-2 * D, "in 2 days"],
    [-90 * M, "in 2 hours"],
  ])("relative, %d ms later: %s", (offset, expected) => {
    expect(shown(<Timestamp date={AT} format="relative" now={at + offset} locale="en-US" />)).toBe(expected);
  });

  it("relative with numeric=always", () => {
    expect(shown(<Timestamp date={AT} format="relative" numeric="always" now={at + D} locale="en-US" />)).toBe("1 day ago");
  });

  it.each([
    [0, "0m"],
    [59 * S, "0m"],
    [M, "1m"],
    [59 * M, "59m"],
    [5 * H + 30 * M, "5h"],
    [3 * D + 23 * H, "3d"],
    [-5 * M, "0m"],
  ])("age, %d ms later: %s", (offset, expected) => {
    expect(shown(<Timestamp date={AT} format="age" now={at + offset} locale="en-US" />)).toBe(expected);
  });

  it("age takes unitDisplay", () => {
    expect(shown(<Timestamp date={AT} format="age" unitDisplay="long" now={at + 5 * H} locale="en-US" />)).toBe("5 hours");
  });

  it("takes now and locale from TimestampProvider; props win", () => {
    render(
      <TimestampProvider now={at + 5 * H} locale="de-DE">
        <Timestamp date={AT} format="relative" />
        <Timestamp date={AT} format="relative" locale="en-US" />
        <Timestamp date={AT} format="age" now={at + 2 * D} />
      </TimestampProvider>
    );
    const times = [...document.querySelectorAll("time")].map(text);
    expect(times).toEqual(["vor 5 Stunden", "5 hours ago", "2 T"]);
  });

  it("never schedules a timer for absolute times or a fixed now", () => {
    vi.useFakeTimers({ now: at });
    render(
      <>
        <Timestamp date={AT} locale="en-US" />
        <Timestamp date={AT} format="age" now={at + H} locale="en-US" />
        <TimestampProvider now={at}>
          <Timestamp date={AT} format="relative" locale="en-US" />
        </TimestampProvider>
      </>
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it("updates at the next unit boundary, from one timer per provider", () => {
    vi.useFakeTimers({ now: at + 58 * S });
    render(
      <TimestampProvider locale="en-US">
        <Timestamp date={AT} format="age" data-testid="age" />
        <Timestamp date={AT} format="relative" data-testid="relative" />
      </TimestampProvider>
    );
    expect(text(screen.getByTestId("age"))).toBe("0m");
    expect(text(screen.getByTestId("relative"))).toBe("58 seconds ago");
    expect(vi.getTimerCount()).toBe(1);

    act(() => vi.advanceTimersByTime(S));
    expect(text(screen.getByTestId("relative"))).toBe("59 seconds ago");
    act(() => vi.advanceTimersByTime(S));
    expect(text(screen.getByTestId("age"))).toBe("1m");
    expect(text(screen.getByTestId("relative"))).toBe("1 minute ago");

    // From minutes on, relative wakes on the half minute and age on the minute.
    act(() => vi.advanceTimersByTime(29 * S));
    expect(text(screen.getByTestId("relative"))).toBe("1 minute ago");
    act(() => vi.advanceTimersByTime(S));
    expect(text(screen.getByTestId("relative"))).toBe("2 minutes ago");
    expect(text(screen.getByTestId("age"))).toBe("1m");
    act(() => vi.advanceTimersByTime(30 * S));
    expect(text(screen.getByTestId("age"))).toBe("2m");

    // An hour on, both have moved to hours.
    act(() => vi.advanceTimersByTime(H));
    expect(text(screen.getByTestId("age"))).toBe("1h");
    expect(text(screen.getByTestId("relative"))).toBe("1 hour ago");
    expect(vi.getTimerCount()).toBe(1);
  });

  it("counts down to a future time without skipping a value", () => {
    // Exactly on a rounding boundary: 1.5 minutes rounds away to "in 2 minutes".
    vi.useFakeTimers({ now: at - 90 * S });
    render(<Timestamp date={AT} format="relative" locale="en-US" data-testid="future" />);
    const future = () => text(screen.getByTestId("future"));
    expect(future()).toBe("in 2 minutes");

    act(() => vi.advanceTimersByTime(1));
    expect(future()).toBe("in 1 minute");
    // Seconds take over once the rest rounds to under a minute, at 59.499s.
    act(() => vi.advanceTimersByTime(30 * S + 499));
    expect(future()).toBe("in 1 minute");
    act(() => vi.advanceTimersByTime(1));
    expect(future()).toBe("in 59 seconds");

    // The last half second reads "now" and does not wake every millisecond.
    act(() => vi.advanceTimersByTime(59 * S));
    expect(future()).toBe("now");
    // The next wake is the past side's first change, not every millisecond.
    act(() => vi.advanceTimersToNextTimer());
    expect(Date.now()).toBe(at + 500);
    expect(future()).toBe("1 second ago");
  });

  it("renders the server's initialNow while hydrating, then follows the clock", async () => {
    const ui = (
      <TimestampProvider initialNow={at + 5 * M} locale="en-US">
        <Timestamp date={AT} format="relative" />
      </TimestampProvider>
    );
    const html = renderToString(ui);
    expect(html).toContain("5 minutes ago");

    // The client hydrates two hours later.
    vi.useFakeTimers({ now: at + 2 * H, toFake: ["Date", "setTimeout", "clearTimeout"] });
    const error = vi.spyOn(console, "error");
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(container, ui, { onRecoverableError: (e) => console.error(e) });
    });
    expect(error).not.toHaveBeenCalled();
    expect(text(container.querySelector("time")!)).toBe("2 hours ago");
    act(() => root.unmount());
    container.remove();
  });

  it("has no axe violations", async () => {
    const { container } = render(<Timestamp date={AT} format="age" now={at + H} locale="en-US" />);
    await expectNoAxeViolations(container);
  });
});
