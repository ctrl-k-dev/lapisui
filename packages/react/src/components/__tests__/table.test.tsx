import type * as React from "react";
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@ctrl-k/lapis-react/components/table";

const ui = (
  <Table className="custom">
    <TableCaption>Invoices</TableCaption>
    <TableHeader>
      <TableRow>
        <TableHead>Name</TableHead>
        <TableHead>Amount</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow>
        <TableCell>Acme</TableCell>
        <TableCell>$10</TableCell>
      </TableRow>
    </TableBody>
    <TableFooter>
      <TableRow>
        <TableCell>Total</TableCell>
        <TableCell>$10</TableCell>
      </TableRow>
    </TableFooter>
  </Table>
);

describe("Table", () => {
  it("is a table named by its caption", () => {
    render(ui);
    const table = screen.getByRole("table", { name: "Invoices" });
    expect(table).toHaveAttribute("data-slot", "table");
    expect(table).toHaveClass("custom");
  });

  it("exposes header, row and cell roles", () => {
    render(ui);
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Name", "Amount"]);
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByRole("cell", { name: "Acme" })).toHaveAttribute("data-slot", "table-cell");
  });

  it("wraps the table in a container and tags every part with a data-slot", () => {
    const { container } = render(ui);
    for (const slot of ["table-container", "table-header", "table-body", "table-footer", "table-row", "table-head", "table-caption"]) {
      expect(container.querySelector(`[data-slot=${slot}]`), slot).toBeInTheDocument();
    }
    expect(container.querySelector("[data-slot=table-container]")).toContainElement(screen.getByRole("table"));
  });

  describe("while wider than its container", () => {
    // jsdom has no layout, so every element reports these widths.
    const overflow = () => {
      vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(500);
      vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
    };
    afterEach(() => vi.restoreAllMocks());
    const table = (props: React.ComponentProps<typeof Table>, caption?: React.ReactNode) => (
      <Table {...props}>
        {caption}
        <TableBody>
          <TableRow>
            <TableCell>Acme</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    it("is a focusable region named by the caption", async () => {
      overflow();
      const { container } = render(ui);
      expect(screen.getByRole("region", { name: "Invoices" })).toHaveAttribute("tabindex", "0");
      await expectNoAxeViolations(container);
    });

    it("is a focusable region even when it overflows by a single pixel", () => {
      overflow();
      vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(301);
      render(ui);
      expect(screen.getByRole("region", { name: "Invoices" })).toHaveAttribute("tabindex", "0");
    });

    it("measures again when a font finishes loading", () => {
      const fonts = new EventTarget();
      Object.defineProperty(document, "fonts", { value: fonts, configurable: true });
      try {
        const { unmount } = render(ui);
        expect(screen.queryByRole("region")).not.toBeInTheDocument();
        overflow();
        act(() => void fonts.dispatchEvent(new Event("loadingdone")));
        expect(screen.getByRole("region", { name: "Invoices" })).toHaveAttribute("tabindex", "0");
        unmount();
      } finally {
        Reflect.deleteProperty(document, "fonts");
      }
    });

    it("prefers scrollLabel, then the table's own name, then the caption, then a default", () => {
      overflow();
      const caption = <TableCaption id="own">Invoices</TableCaption>;
      const { rerender } = render(table({ scrollLabel: "Scroll me", "aria-label": "Orders" }, caption));
      expect(screen.getByRole("region")).toHaveAccessibleName("Scroll me");
      rerender(table({ "aria-label": "Orders" }, caption));
      expect(screen.getByRole("region")).toHaveAccessibleName("Orders");
      rerender(table({}, caption));
      expect(screen.getByRole("region")).toHaveAccessibleName("Invoices");
      rerender(table({}));
      expect(screen.getByRole("region")).toHaveAccessibleName("Table");
    });

    it("is not a tab stop when everything fits", () => {
      const { container } = render(ui);
      expect(screen.queryByRole("region")).not.toBeInTheDocument();
      expect(container.querySelector("[data-slot=table-container]")).not.toHaveAttribute("tabindex");
    });
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
