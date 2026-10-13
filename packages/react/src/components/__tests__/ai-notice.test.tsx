import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AiNotice } from "@ctrl-k/lapis-react/components/ai-notice";
import { expectNoAxeViolations } from "./axe";

describe("AiNotice", () => {
  it("is a note, not an alert", () => {
    render(<AiNotice title="AI-generated summary">Dates may be wrong; check them against the contract.</AiNotice>);
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("AI-generated summary");
    expect(note).toHaveTextContent("Dates may be wrong");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders a learn-more link and an inline variant", () => {
    const { rerender } = render(<AiNotice learnMoreHref="/ai">Answers can be wrong.</AiNotice>);
    expect(screen.getByRole("link", { name: "Learn how this works" })).toHaveAttribute("href", "/ai");
    rerender(<AiNotice variant="inline">Answers can be wrong.</AiNotice>);
    expect(screen.getByRole("note")).toHaveAttribute("data-variant", "inline");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <div>
        <AiNotice title="Summary by AI" learnMoreHref="#">Check figures before sharing.</AiNotice>
        <AiNotice variant="inline">AI can make mistakes.</AiNotice>
      </div>
    );
    await expectNoAxeViolations(container);
  });
});
