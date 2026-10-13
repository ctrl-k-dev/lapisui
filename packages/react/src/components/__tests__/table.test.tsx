import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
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

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
