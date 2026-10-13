import { describe, expect, it } from "vitest"

import { LinkError, lineFromStack, resolveSpecifier, rewriteModule } from "./rewrite"

describe("resolveSpecifier", () => {
  it("maps Lapis entry points onto the barrel", () => {
    for (const spec of [
      "@ctrl-k/lapis",
      "@ctrl-k/lapis/button",
      "@ctrl-k/lapis/dropdown-menu",
      "@ctrl-k/lapis-react",
      "@ctrl-k/lapis-react/components/button",
      "@ctrl-k/lapis-react/lib/utils",
    ]) {
      expect(resolveSpecifier(spec), spec).toBe("@ctrl-k/lapis")
    }
  })

  it("knows the supported packages and ignores the global stylesheet", () => {
    expect(resolveSpecifier("react")).toBe("react")
    expect(resolveSpecifier("react/jsx-runtime")).toBe("react/jsx-runtime")
    expect(resolveSpecifier("lucide-react")).toBe("lucide-react")
    expect(resolveSpecifier("recharts")).toBe("recharts")
    expect(resolveSpecifier("@tanstack/react-form")).toBe("@tanstack/react-form")
    expect(resolveSpecifier("@ctrl-k/lapis/globals.css")).toBe("ignore")
    expect(resolveSpecifier("lodash")).toBeNull()
    expect(resolveSpecifier("@ctrl-k/lapis/../../secret")).toBeNull()
  })
})

describe("rewriteModule", () => {
  it("rewrites every import form and keeps line numbers", () => {
    const source = [
      'import {jsx as _jsx} from "react/jsx-runtime";import { Button, Card as C, } from "@ctrl-k/lapis"',
      'import React, { useState } from "react"',
      'import * as Icons from "lucide-react"',
      "import {",
      "  BarChart,",
      '} from "recharts"',
      'import "@ctrl-k/lapis/globals.css"',
      "export default function App() {",
      "  return null",
      "}",
    ].join("\n")
    const { code, imports } = rewriteModule(source)
    expect(code.split("\n").slice(0, 10).length).toBe(10)
    expect(code).toContain('const { "jsx": _jsx } = __scope["react/jsx-runtime"];')
    expect(code).toContain('const { Button, "Card": C } = __scope["@ctrl-k/lapis"];')
    expect(code).toContain('const React = __default(__scope["react"]); const { useState } = __scope["react"];')
    expect(code).toContain('const Icons = __scope["lucide-react"];')
    expect(code.split("\n")[7]).toBe("function App() {")
    expect(code).toContain('__exports["default"] = App;')
    expect(code).not.toMatch(/^\s*(import|export)\b/m)
    expect(imports.map((i) => [i.key, i.line])).toEqual([
      ["react/jsx-runtime", 1],
      ["@ctrl-k/lapis", 1],
      ["react", 2],
      ["lucide-react", 3],
      ["recharts", 4],
    ])
    expect(imports[4]!.names).toEqual(["BarChart"])
  })

  it("handles default expressions and named exports", () => {
    expect(rewriteModule("export default () => null").code).toBe("__exports.default = () => null")
    const { code } = rewriteModule("export const App = () => null")
    expect(code).toContain("const App = () => null")
    expect(code).toContain('__exports["App"] = App;')
    expect(rewriteModule("function X() {}\nexport { X as default }").code).toContain('__exports["default"] = X;')
  })

  it("reports unsupported modules with their line", () => {
    try {
      rewriteModule('const a = 1\nimport _ from "lodash"')
      throw new Error("expected LinkError")
    } catch (error) {
      expect(error).toBeInstanceOf(LinkError)
      expect((error as LinkError).line).toBe(2)
      expect((error as LinkError).message).toContain('"lodash"')
    }
  })
})

describe("lineFromStack", () => {
  it("reads the line of the evaluated file", () => {
    expect(lineFromStack("Error\n    at App (playground.tsx:7:3)", "playground.tsx", 2)).toBe(5)
    expect(lineFromStack("Error\n    at x (other.js:7:3)", "playground.tsx", 2)).toBeUndefined()
  })
})
