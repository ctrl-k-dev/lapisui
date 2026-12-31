---
name: lapis-parity
description: Review a LapisUI change for inconsistencies between public React behavior, package exports, docs scenarios, accessibility guidance and MCP answers. Use before opening a component PR or when reviewing a change to an existing component, token or guide.
---

# Review Lapis parity

Read docs/component-parity.md from the repository root. Review only. Do not edit files, publish comments or open a PR.

1. Use the requested PR base and head. For local work include staged, unstaged and relevant new files. State the comparison used. If the base is unavailable, identify what you could review.
2. Describe each changed consumer-visible promise in one sentence. Trace each to its implementation, then search unchanged files for the same prop, symbol, slug or guidance. Follow aliases and re-exports.
3. Apply the relevant rows of the policy. Inspect the actual scenario, displayed snippet and generated MCP entry. Compare defaults, constraints and keyboard behavior. Check whether existing tests exercise the changed behavior. Distinguish static inspection from observed runtime behavior.
4. Report only gaps introduced or exposed by this change. For each, give the changed file and line, conflicting evidence, consumer impact and smallest fix. If evidence is missing, list it as unverified. Avoid requiring file edits when existing coverage still applies.
5. End with a short PR summary covering public API, examples, MCP and verification. State which checks were run. If no discrepancies were found, say so.
