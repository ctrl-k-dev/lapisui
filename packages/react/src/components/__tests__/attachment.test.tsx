import * as React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Attachment, AttachmentGroup, AttachmentTitle } from "@ctrl-k/lapis-react/components/attachment";
import { expectNoAxeViolations } from "./axe";

const group = (props: React.ComponentProps<typeof AttachmentGroup> = {}) => (
  <AttachmentGroup {...props}>
    <Attachment>
      <AttachmentTitle>report.pdf</AttachmentTitle>
    </Attachment>
  </AttachmentGroup>
);

describe("AttachmentGroup", () => {
  afterEach(() => vi.restoreAllMocks());

  it("is a plain element while everything fits", () => {
    const ref = React.createRef<HTMLDivElement>();
    const { container } = render(group({ ref }));
    expect(ref.current).toBe(container.firstElementChild);
    expect(ref.current).not.toHaveAttribute("tabindex");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("is a focusable, named region while it overflows", async () => {
    // jsdom has no layout, so every element reports these widths.
    vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(500);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
    const { container, rerender } = render(group());
    expect(screen.getByRole("region", { name: "Attachments" })).toHaveAttribute("tabindex", "0");
    await expectNoAxeViolations(container);
    rerender(group({ role: "group", "aria-label": "Files" }));
    expect(screen.getByRole("group", { name: "Files" })).toHaveAttribute("tabindex", "0");
  });
});
