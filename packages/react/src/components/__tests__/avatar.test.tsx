import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoAxeViolations } from "./axe";

import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@ctrl-k/lapis-react/components/avatar";

describe("Avatar", () => {
  it("shows the fallback when no image loads (jsdom never loads images)", () => {
    const { container } = render(
      <Avatar className="custom" size="lg">
        <AvatarImage src="/nope.png" alt="Jane Doe" />
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
    );
    expect(screen.getByText("JD")).toHaveAttribute("data-slot", "avatar-fallback");
    const root = container.querySelector("[data-slot=avatar]");
    expect(root).toHaveClass("custom");
    expect(root).toHaveAttribute("data-size", "lg");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("defaults to the default size", () => {
    const { container } = render(
      <Avatar>
        <AvatarFallback>A</AvatarFallback>
      </Avatar>
    );
    expect(container.querySelector("[data-slot=avatar]")).toHaveAttribute("data-size", "default");
  });

  it("renders badge and group parts", () => {
    const { container } = render(
      <AvatarGroup className="grp">
        <Avatar>
          <AvatarFallback>A</AvatarFallback>
          <AvatarBadge />
        </Avatar>
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
    );
    expect(container.querySelector("[data-slot=avatar-group]")).toHaveClass("grp");
    expect(container.querySelector("[data-slot=avatar-badge]")).toBeInTheDocument();
    expect(container.querySelector("[data-slot=avatar-group-count]")).toHaveTextContent("+3");
  });

  it("has no axe violations", async () => {
    const { container } = render(
      <Avatar>
        <AvatarFallback>JD</AvatarFallback>
      </Avatar>
    );
    await expectNoAxeViolations(container);
  });
});
