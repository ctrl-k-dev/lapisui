/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoAxeViolations } from "./axe";

import tokens from "@ctrl-k/lapis-tokens/tokens.json" with { type: "json" };
import { Badge } from "@ctrl-k/lapis-react/components/badge";
import { Card } from "@ctrl-k/lapis-react/components/card";
import { Meter } from "@ctrl-k/lapis-react/components/meter";
import { Toggle } from "@ctrl-k/lapis-react/components/toggle";
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group";

// Read from disk: vitest runs with `css: false`, which empties CSS imports, and jsdom gives import.meta.url an http scheme.
const css = readFileSync(join(process.cwd(), "src/styles/globals.css"), "utf8");
const flat = tokens as Record<string, unknown>;

describe("categorical tone", () => {
  it.each([1, 2, 3, 4, 5])("data-tone=%i sets --tone from the tone-%i token, in both themes", (n) => {
    const rule = new RegExp(`\\[data-tone="${n}"\\]\\s*\\{\\s*--tone:\\s*var\\(--tone-${n}\\);\\s*\\}`);
    expect(css).toMatch(rule);
    expect(typeof flat[`semantic.light.tone-${n}`]).toBe("string");
    expect(typeof flat[`semantic.dark.tone-${n}`]).toBe("string");
  });

  it("exposes tone utilities that fall back to primary, and a toned variant for wrappers", () => {
    expect(css).toContain("--color-tone: var(--tone, var(--primary));");
    expect(css).toContain("--color-tone-foreground: var(--tone-foreground);");
    expect(css).toContain("@custom-variant toned (&:is([data-tone], [data-tone] *));");
  });

  it("sets data-tone from the tone prop on Toggle, ToggleGroupItem, Badge, Meter and Card", () => {
    const { container } = render(
      <>
        <Toggle tone={1} aria-label="Bold">B</Toggle>
        <ToggleGroup aria-label="Releases">
          <ToggleGroupItem value="r3" tone={2} variant="outline">R3</ToggleGroupItem>
        </ToggleGroup>
        <Badge tone={3}>R4</Badge>
        <Meter value={3} max={5} tone={4} aria-label="Targets" />
        <Card tone={5}>Release 5</Card>
      </>
    );
    expect(screen.getByRole("button", { name: "Bold" })).toHaveAttribute("data-tone", "1");
    expect(screen.getByRole("button", { name: "R3" })).toHaveAttribute("data-tone", "2");
    expect(screen.getByText("R4")).toHaveAttribute("data-tone", "3");
    expect(screen.getByRole("meter")).toHaveAttribute("data-tone", "4");
    expect(container.querySelector("[data-slot=card]")).toHaveAttribute("data-tone", "5");
  });

  it("styles each part from the tone through the toned variant, so a wrapper's data-tone works too", () => {
    render(
      <div data-tone="2">
        <ToggleGroup aria-label="Releases">
          <ToggleGroupItem value="r3" variant="outline">R3</ToggleGroupItem>
        </ToggleGroup>
        <Badge>R3</Badge>
        <Meter max={20} segments={[{ value: 12 }, { value: 3, pattern: "striped" }]} aria-valuetext="15 of 20, 3 deploying" aria-label="Staging" />
      </div>
    );
    const item = screen.getByRole("button", { name: "R3" });
    expect(item).not.toHaveAttribute("data-tone");
    expect(item.closest("[data-tone]")).toHaveAttribute("data-tone", "2");
    expect(item).toHaveClass("toned:border-tone", "toned:aria-pressed:bg-tone", "toned:aria-pressed:text-tone-foreground");
    expect(screen.getByText("R3", { selector: "[data-slot=badge]" })).toHaveClass("toned:bg-tone", "toned:text-tone-foreground");
    expect(document.querySelector("[data-slot=meter-track]")).toHaveClass("text-tone");
  });

  it("leaves parts without a tone untouched", () => {
    render(<Badge>New</Badge>);
    expect(screen.getByText("New")).not.toHaveAttribute("data-tone");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <div data-tone="1">
        <ToggleGroup aria-label="Releases">
          <ToggleGroupItem value="r3" variant="outline">R3</ToggleGroupItem>
        </ToggleGroup>
        <Badge tone={2}>R2</Badge>
      </div>
    );
    await expectNoAxeViolations(container);
  });
});
