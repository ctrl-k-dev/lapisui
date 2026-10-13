import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@ctrl-k/lapis-react/components/breadcrumb";

const ui = (
  <Breadcrumb className="custom">
    <BreadcrumbList>
      <BreadcrumbItem>
        <BreadcrumbLink href="/">Home</BreadcrumbLink>
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      <BreadcrumbItem>
        <BreadcrumbEllipsis />
      </BreadcrumbItem>
      <BreadcrumbSeparator />
      <BreadcrumbItem>
        <BreadcrumbPage>Current</BreadcrumbPage>
      </BreadcrumbItem>
    </BreadcrumbList>
  </Breadcrumb>
);

describe("Breadcrumb", () => {
  it("is a labelled navigation landmark with a list", () => {
    render(ui);
    const nav = screen.getByRole("navigation", { name: "breadcrumb" });
    expect(nav).toHaveAttribute("data-slot", "breadcrumb");
    expect(nav).toHaveClass("custom");
    expect(within(nav).getByRole("list")).toHaveAttribute("data-slot", "breadcrumb-list");
    expect(within(nav).getAllByRole("listitem")).toHaveLength(3); // separators are role=presentation
  });

  it("renders links and marks the current page", () => {
    render(ui);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("data-slot", "breadcrumb-link");
    const page = screen.getByText("Current");
    expect(page).toHaveAttribute("aria-current", "page");
    expect(page).toHaveAttribute("aria-disabled", "true");
  });

  it("hides separators from assistive tech and labels the ellipsis", () => {
    const { container } = render(ui);
    container.querySelectorAll("[data-slot=breadcrumb-separator]").forEach((s) => expect(s).toHaveAttribute("aria-hidden", "true"));
    const ellipsis = container.querySelector("[data-slot=breadcrumb-ellipsis]");
    expect(ellipsis?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(ellipsis).toHaveTextContent("More");
  });

  it("supports the render prop on links", () => {
    render(
      <BreadcrumbLink render={<button type="button" />}>Go</BreadcrumbLink>
    );
    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
