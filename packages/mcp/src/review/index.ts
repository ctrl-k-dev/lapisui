import { readFile } from "node:fs/promises"
import { basename, extname, resolve } from "node:path"

import { docsUrl, type LapisIndex, type Rule, type Severity } from "../data.ts"
import { runChecks } from "./checks.ts"
import { lintFiles, lintSource, type OxlintDiagnostic, type OxlintResult } from "./oxlint.ts"

export interface Finding {
  ruleId: string
  severity: Severity
  line: number
  column: number
  message: string
  suggestion: string
  docsUrl: string
  /** Set when reviewing files. */
  file?: string
  /** `oxlint` (the Lapis lint preset) or `review` (TSX checks). */
  source: "oxlint" | "review"
}

export interface TopSuggestion {
  ruleId: string
  severity: Severity
  count: number
  title: string
  fix: string
  docsUrl: string
}

export interface ReviewResult {
  /** 0–100. Errors cost 12, warnings 4, info 1; each rule costs at most 30. */
  score: number
  summary: {
    errors: number
    warnings: number
    info: number
    files: number
    oxlint: string
    parseErrors?: string[]
    text: string
  }
  findings: Finding[]
  topSuggestions: TopSuggestion[]
}

export interface ReviewInput {
  code?: string
  files?: string[]
  /** File name used for a snippet (decides TSX vs JSX parsing). Default `snippet.tsx`. */
  filename?: string
}

/**
 * Lint codes that only reflect a snippet being partial (helpers and imports
 * omitted, hooks at the top level), not problems in it.
 */
const SNIPPET_NOISE = new Set([
  "eslint(no-unused-vars)",
  "react(jsx-no-undef)",
  "react(only-export-components)",
  "react-hooks(rules-of-hooks)",
])

const WEIGHT: Record<Severity, number> = { error: 12, warning: 4, info: 1 }
const RANK: Record<Severity, number> = { error: 0, warning: 1, info: 2 }
const SOURCE_EXT = new Set([".tsx", ".ts", ".jsx", ".js", ".mjs", ".mts"])

function lineStarts(code: string): number[] {
  const starts = [0]
  for (let i = 0; i < code.length; i++) if (code[i] === "\n") starts.push(i + 1)
  return starts
}

function position(starts: number[], offset: number) {
  let low = 0
  let high = starts.length - 1
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (starts[mid]! <= offset) low = mid
    else high = mid - 1
  }
  return { line: low + 1, column: offset - starts[low]! + 1 }
}

export function createReviewer(index: LapisIndex, baseUrl: string) {
  const rules = new Map(index.rules.map((rule) => [rule.id, rule]))
  const byLintCode = new Map<string, Rule>()
  for (const rule of index.rules) for (const code of rule.lint ?? []) byLintCode.set(code, rule)
  const ruleUrl = (rule: Rule | undefined) => docsUrl(baseUrl, rule?.docsPath ?? "/guides/linting")

  function fromOxlint(d: OxlintDiagnostic, file?: string): Finding {
    const rule = byLintCode.get(d.code)
    // Generic lint findings (unused vars, hooks) matter less here than design-system rules.
    const severity: Severity = rule ? rule.severity : d.severity === "error" ? "warning" : "info"
    return {
      ruleId: rule?.id ?? `oxlint/${d.code}`,
      severity,
      line: d.line,
      column: d.column,
      message: d.message,
      suggestion: d.help ?? rule?.summary ?? "",
      docsUrl: rule ? ruleUrl(rule) : (d.url ?? ruleUrl(undefined)),
      ...(file ? { file } : {}),
      source: "oxlint",
    }
  }

  function reviewSource(code: string, filename: string, file?: string) {
    const starts = lineStarts(code)
    const { findings, parseError, prepared, snippet } = runChecks(filename, code, {
      exports: index.conventions.exports,
      subpathExports: index.conventions.subpathExports,
      typeExports: index.conventions.typeExports,
    })
    return {
      parseError,
      prepared,
      snippet,
      findings: findings.map((raw): Finding => {
        const rule = rules.get(raw.ruleId)
        return {
          ruleId: raw.ruleId,
          severity: raw.severity ?? rule?.severity ?? "warning",
          ...position(starts, raw.offset),
          message: raw.message,
          suggestion: raw.suggestion,
          docsUrl: ruleUrl(rule),
          ...(file ? { file } : {}),
          source: "review",
        }
      }),
    }
  }

  /** Review findings win over the same rule on the same line from oxlint (they carry a suggestion). */
  function merge(review: Finding[], lint: Finding[]): Finding[] {
    const key = (f: Finding) => `${f.file ?? ""}:${f.ruleId}:${f.line}`
    const seen = new Set(review.map(key))
    return [...review, ...lint.filter((f) => !seen.has(key(f)))].sort(
      (a, b) =>
        (a.file ?? "").localeCompare(b.file ?? "") || a.line - b.line || a.column - b.column || RANK[a.severity] - RANK[b.severity]
    )
  }

  function summarize(findings: Finding[], files: number, oxlint: OxlintResult, parseErrors: string[]): ReviewResult {
    const count = (severity: Severity) => findings.filter((f) => f.severity === severity).length
    const perRule = new Map<string, Finding[]>()
    for (const finding of findings) perRule.set(finding.ruleId, [...(perRule.get(finding.ruleId) ?? []), finding])
    let penalty = 0
    for (const list of perRule.values()) {
      penalty += Math.min(30, list.reduce((sum, f) => sum + WEIGHT[f.severity], 0))
    }
    const score = Math.max(0, Math.round(100 - penalty))
    const topSuggestions = [...perRule.entries()]
      .map(([ruleId, list]): TopSuggestion => {
        const rule = rules.get(ruleId)
        const severity = list.reduce<Severity>((best, f) => (RANK[f.severity] < RANK[best] ? f.severity : best), "info")
        return {
          ruleId,
          severity,
          count: list.length,
          title: rule?.title ?? list[0]!.message,
          fix: rule ? `${rule.summary}\nGood: ${rule.good}` : list[0]!.suggestion,
          docsUrl: list[0]!.docsUrl,
        }
      })
      .sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.count - a.count)
      .slice(0, 5)
    const errors = count("error")
    const warnings = count("warning")
    const info = count("info")
    const oxlintStatus = oxlint.error ? `skipped: ${oxlint.error}` : "ran"
    return {
      score,
      summary: {
        errors,
        warnings,
        info,
        files,
        oxlint: oxlintStatus,
        ...(parseErrors.length ? { parseErrors } : {}),
        text:
          findings.length === 0
            ? `No issues found${parseErrors.length ? " (some code could not be parsed)" : ""}. Score ${score}/100.`
            : `Score ${score}/100: ${errors} error(s), ${warnings} warning(s), ${info} info across ${files} file(s).` +
              (oxlint.error ? ` Lint did not run (${oxlint.error}); only the TSX checks ran.` : ""),
      },
      findings,
      topSuggestions,
    }
  }

  return async function review({ code, files, filename = "snippet.tsx" }: ReviewInput): Promise<ReviewResult> {
    if (files?.length) {
      const paths = [...new Set(files.map((file) => resolve(file)))].filter((file) => SOURCE_EXT.has(extname(file)))
      if (paths.length === 0) throw new Error("review_code reviews .tsx, .ts, .jsx and .js files.")
      const sources = await Promise.all(paths.map(async (path) => ({ path, code: await readFile(path, "utf8") })))
      const lint = await lintFiles(paths)
      const parseErrors: string[] = []
      const review = sources.flatMap(({ path, code: source }) => {
        const result = reviewSource(source, basename(path), path)
        if (result.parseError) parseErrors.push(`${path}: ${result.parseError}`)
        return result.findings
      })
      const lintFindings = lint.diagnostics.map((d) => fromOxlint(d, d.file))
      return summarize(merge(review, lintFindings), paths.length, lint, parseErrors)
    }
    if (code === undefined || code.trim() === "") throw new Error("Pass `code` (a TSX snippet or module) or `files`.")
    const name = basename(filename)
    const result = reviewSource(code, name)
    // Lint what parsed (a wrapped snippet), then map lines back.
    const prepared = result.prepared
    const lint = await lintSource(prepared?.code ?? code, name)
    const lintFindings = lint.diagnostics
      .filter((d) => !(result.snippet && SNIPPET_NOISE.has(d.code)))
      .map((d) => fromOxlint({ ...d, line: prepared ? prepared.line(d.line) : d.line }))
    const findings = merge(result.findings, lintFindings)
    return summarize(findings, 1, lint, result.parseError ? [result.parseError] : [])
  }
}
