import { describe, expect, it } from "vitest";

import { dwell, tokens } from "../dist/index.js";
import flat from "../dist/tokens.json" with { type: "json" };

describe("dwell", () => {
  it("exports the roles, not the steps, in milliseconds", () => {
    expect(dwell).toEqual({ tooltip: 300, submenu: 100 });
  });

  it("points each role at a step named after its value", () => {
    for (const [role, ms] of Object.entries(dwell)) {
      expect(tokens.dwell[role as keyof typeof dwell]).toBe(`${ms}ms`);
      expect(flat).toHaveProperty([`dwell.${ms}`], `${ms}ms`);
    }
  });
});
