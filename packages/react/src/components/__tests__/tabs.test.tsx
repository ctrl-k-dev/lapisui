import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@ctrl-k/lapis-react/components/tabs";
import { expectNoAxeViolations } from "./axe";

const ui = (
  <Tabs defaultValue="a">
    <TabsList aria-label="Sections">
      <TabsTrigger value="a">Alpha</TabsTrigger>
      <TabsTrigger value="b">Beta</TabsTrigger>
      <TabsTrigger value="c">Gamma</TabsTrigger>
    </TabsList>
    <TabsContent value="a">Panel A</TabsContent>
    <TabsContent value="b">Panel B</TabsContent>
    <TabsContent value="c">Panel C</TabsContent>
  </Tabs>
);

describe("Tabs", () => {
  it("renders tablist, tabs and the selected panel", () => {
    render(ui);
    expect(screen.getByRole("tablist")).toBeInTheDocument();
    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Panel A");
  });

  it("moves with arrow keys, Home and End", async () => {
    const user = userEvent.setup();
    render(ui);
    await user.tab();
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveFocus();
  });

  it("selects a tab on click", async () => {
    const user = userEvent.setup();
    render(ui);
    await user.click(screen.getByRole("tab", { name: "Beta" }));
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Beta" })).toHaveTextContent("Panel B");
    // Base UI keeps the outgoing panel mounted (inert, data-ending-style) until its exit
    // transition finishes, then unmounts it asynchronously.
    await waitFor(() => expect(screen.getAllByRole("tabpanel")).toHaveLength(1));
    expect(screen.queryByText("Panel A")).not.toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = render(ui);
    await expectNoAxeViolations(container);
  });
});
