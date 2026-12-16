import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import { Meter, MeterLabel, MeterValue, type MeterSegment } from "@ctrl-k/lapis-react/components/meter";

afterEach(() => vi.restoreAllMocks());

describe("Meter", () => {
  it("exposes meter semantics for a single value", () => {
    render(
      <Meter value={60} locale="en-US">
        <MeterLabel>Storage used</MeterLabel>
        <MeterValue />
      </Meter>
    );
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow", "60");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "100");
    expect(meter).toHaveAttribute("aria-valuetext", "60%");
    expect(meter).toHaveAccessibleName("Storage used");
    expect(meter.querySelector("[data-slot=meter-indicator]")).toBeInTheDocument();
    expect(meter.querySelector("[data-slot=meter-value]")).toHaveTextContent("60%");
  });

  it("sums segments into aria-valuenow and keeps the given aria-valuetext", () => {
    render(
      <Meter
        max={20}
        segments={[{ value: 12 }, { value: 3, pattern: "striped" }]}
        aria-valuetext="15 of 20, 3 deploying"
      >
        <MeterLabel>Staging</MeterLabel>
      </Meter>
    );
    const meter = screen.getByRole("meter", { name: "Staging" });
    expect(meter).toHaveAttribute("aria-valuenow", "15");
    expect(meter).toHaveAttribute("aria-valuemin", "0");
    expect(meter).toHaveAttribute("aria-valuemax", "20");
    expect(meter).toHaveAttribute("aria-valuetext", "15 of 20, 3 deploying");
  });

  it("draws each segment at its share of the track, in order, with its pattern", () => {
    const { container } = render(
      <Meter
        max={20}
        segments={[{ value: 12 }, { value: 3, pattern: "striped" }]}
        aria-valuetext="15 of 20, 3 deploying"
        aria-label="Staging"
      />
    );
    const segments = [...container.querySelectorAll<HTMLElement>("[data-slot=meter-segment]")];
    expect(segments.map((s) => s.style.getPropertyValue("--meter-segment"))).toEqual(["60%", "15%"]);
    expect(segments.map((s) => s.dataset.pattern)).toEqual(["solid", "striped"]);
    expect(segments[1]).toHaveClass("bg-stripes");
    expect(container.querySelector("[data-slot=meter-indicator]")).not.toBeInTheDocument();
  });

  it("clips segments that run past max and clamps aria-valuenow", () => {
    const { container } = render(
      <Meter max={10} segments={[{ value: 8 }, { value: 5 }]} aria-valuetext="13 of 10" aria-label="Over" />
    );
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "10");
    const widths = [...container.querySelectorAll<HTMLElement>("[data-slot=meter-segment]")].map((s) => s.style.getPropertyValue("--meter-segment"));
    expect(widths).toEqual(["80%", "20%"]);
  });

  it("stacks segments on min, so the announced value matches the fill", () => {
    const { container } = render(
      <Meter min={20} max={100} segments={[{ value: 60 }]} locale="en-US" aria-label="Quota" />
    );
    const meter = screen.getByRole("meter", { name: "Quota" });
    expect(meter).toHaveAttribute("aria-valuenow", "80");
    expect(meter).toHaveAttribute("aria-valuemin", "20");
    expect(meter).toHaveAttribute("aria-valuetext", "75%");
    const segment = container.querySelector<HTMLElement>("[data-slot=meter-segment]")!;
    expect(segment.style.getPropertyValue("--meter-segment")).toBe("75%");
  });

  it("allows one segment without aria-valuetext", () => {
    render(<Meter max={4} segments={[{ value: 1, pattern: "striped" }]} aria-label="Deploying" locale="en-US" />);
    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuetext", "25%");
  });

  it("warns in development when several segments have no aria-valuetext", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const segments: MeterSegment[] = [{ value: 1 }, { value: 2 }];
    // @ts-expect-error several segments require aria-valuetext
    render(<Meter segments={segments} aria-label="Missing text" />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("aria-valuetext"));
  });

  it("renders data-slots and merges className", () => {
    const { container } = render(<Meter value={10} aria-label="Quota" className="w-40" />);
    expect(container.querySelector("[data-slot=meter]")).toHaveClass("w-40");
    expect(container.querySelector("[data-slot=meter-track]")).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <Meter max={20} segments={[{ value: 12 }, { value: 3, pattern: "striped" }]} aria-valuetext="15 of 20, 3 deploying">
        <MeterLabel>Staging</MeterLabel>
        <MeterValue>{() => "15 of 20"}</MeterValue>
      </Meter>
    );
    await expectNoAxeViolations(container);
  });
});
