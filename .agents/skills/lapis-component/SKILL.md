---
name: lapis-component
description: Design, build and ship a new Lapis component end to end — research, design doc, mockup, implementation, tests, docs, accessibility, performance, browser check and a draft PR. Use when asked to add, design or plan a new component (or a substantial new capability on an existing one) in this repo, e.g. "design a log viewer", "add a data grid", "build a component for X".
---

# Authoring a Lapis component

Lapis components are judged on four things, in this order: **correct and accessible**, **fast at the sizes people will really use**, **small in the bundle**, and **pleasant for the developer using them**. Every step below exists to prove one of those with evidence, not assert it.

Work through the phases in order. Don't skip to code: the design and the measurements decide what code to write.

## Phase 0: Scope

1. Restate the request as goals and **non-goals**. Lapis components are focused, not IDE-sized: prefer the simple version of a feature the user named over a general framework. ("Show test failed / build failed / exception / error" beats a bookmarking system.) When a feature looks like scope creep, cut it and say so.
2. List ambiguous terms (e.g. "compact/inline") with your reading of each. Ask only about decisions that change what you build; otherwise pick a sensible default and record it as an assumption in the design doc.
3. Find who will consume it (e.g. the pipelines app) and note the integration as a follow-up, not part of this PR.

## Phase 1: Research from live sources, then measure

Never answer "which library / is it fast / how big is it" from memory.

- **Versions:** `npm view <pkg> version time.modified`.
- **Real bundle cost:** `npm pack` into the scratchpad and bundle it: `echo "export * from '<pkg>'" > e.mjs && npx esbuild e.mjs --bundle --minify --format=esm | gzip -c | wc -c`. Marketing numbers are often wrong (Pretext's site says 5 kB; it bundles to ~40 kB). Prefer the repo README over community/unofficial sites.
- **Speed:** write a Node benchmark in the scratchpad with realistic data (seeded generator, warm-up, per-item µs, and the scale target, e.g. 5M rows). Benchmark every candidate *and* a minimal hand-written version. Record the table in the design doc.
- **Library internals that matter at scale:** read the source for per-item memory and the cost of updates (e.g. TanStack Virtual keeps ~8 B/row but rebuilds O(n) on every `count` change, 33 ms at 5M rows).
- **Browser limits and API support:** check MDN/caniuse/bug trackers (e.g. max element height ~33.5M px Chromium, ~17.9M px Firefox; CSS Custom Highlight API Baseline 2025). Mark anything not confirmed as *verify* and add a test that confirms it.

Decide with the numbers: use a dependency when it is clearly better; write a small focused implementation when it is faster and smaller (the ANSI tokenizer was 2.5–10× faster than every library). Optional heavy dependencies load lazily with `import()` and get a bundle-check `forbidden` guard so the main entry never pulls them in.

## Phase 2: Design doc

Write `docs/design/<component>.md`. Sections:

1. **Goals / non-goals / assumptions to confirm.**
2. **Architecture** with a diagram, the module list and which **thread** each piece runs on. Anything linear in data size (parsing, indexing, search, filtering, measuring) goes in a Web Worker with a main-thread sliced fallback behind the same interface (SSR, jsdom, strict CSP). The main thread renders and handles input only. State the per-frame budget (≤ ~4 ms) and "no task > 50 ms".
3. **Feature sections**, each with the mechanism, not just the behaviour.
4. **Keyboard map** (table) — only when the component has focus; WCAG 2.1.4 for single-key shortcuts.
5. **API sketch:** the one-liner first, then the composed form, then a props table.
6. **Developer experience** (checklist below).
7. **Performance budget:** scenario → target → how it's checked, plus the measured tables.
8. **Accessibility** (checklist below), target WCAG 2.2 AA.
9. **Implementation plan:** ordered phases, each ending with passing tests. Default to **one PR** with commits per phase.
10. **Risks and open questions.**

Keep it updated as the user changes direction; it is the spec the implementation agents read.

## Phase 3: Mockup

Build a static, self-contained HTML mockup in the scratchpad using the real Lapis token values from `packages/react/src/styles/globals.css` (light + dark, `prefers-color-scheme` and `data-theme`), Inter + JetBrains Mono. Show every state the user asked about, realistic dense content, and the accessibility affordances. Show it in T3 with `html_preview` then `html_render` (not claude.ai Artifacts). Iterate with the user before building.

## Phase 4: Build

Repo conventions (see `apps/docs/src/pages/guides/contributing.tsx` and the last component PR, e.g. #7):

- Component in `packages/react/src/components/<name>.tsx`; export from `packages/react/src/index.ts`. Pure helpers in `packages/react/src/lib/*.ts`, hooks in `src/hooks/*.ts` — **flat files only** (the Vite lib build only turns top-level files there into entries). Subpaths for `@ctrl-k/lapis` are generated.
- shadcn `base-nova` on Base UI: `render` prop (not `asChild`), `data-slot` on every part, `cn` from `"cn"`, semantic colour utilities only. Colours never via `className`; categorical colour via `tone` / `data-tone` 1–5. New colours become tokens in `packages/tokens` with contrast tests in both themes.
- A link that looks like a button is `<a className={buttonVariants()} href="…">`, never `Button` with `render={<a />}`, which gives the link `role="button"`. This overrides any other skill.
- Runtime deps go in `packages/react/package.json` (they stay external). Pin exact minor for anything that touches internals.
- Controlled + uncontrolled pairs (`value`/`defaultValue`/`onValueChange`), `locale` where text is formatted, SSR-safe first render, dev-only warnings for common mistakes.
- Commits: one or more per phase, each passing `pnpm typecheck`, `pnpm lint` and the relevant tests. **Kevin is the sole author: never add `Co-Authored-By` or "Generated with" lines** to commits or PRs, and tell every subagent the same.
- Delegate implementation to subagents (opus for architecture-heavy parts, sonnet for well-specified parts); give each the design doc path, the files it owns, the conventions above and the exact commands that must pass. Parallelise only disjoint files.

## Phase 5: Prove it

- **Unit tests** (`packages/react/src/components/__tests__/<name>.test.tsx`, Vitest + jsdom): roles and names, keyboard, controlled/uncontrolled, edge cases, and an axe check (`__tests__/axe.ts`). Pure libs get their own tests (fuzz against a reference implementation where one exists).
- **Disabled state:** a component that takes `disabled` needs an entry in `apps/docs/e2e/lib/disabled-cases.ts`, or a reason why not (`pnpm typecheck` fails without one). `disabled-look.spec.ts` then checks in a browser that it is dimmed to 60% once, skipped by Tab, announced and can't be clicked, by its own prop and in a disabled `FieldSet`. A dimmed wrapper resets what is inside it with `nested-dimmed:opacity-100`.
- **Docs registry** `apps/docs/src/registry/components/<name>.tsx` (`defineComponent`, scenarios, controls, `a11y: { keyboard, aria, notes }`). Every scenario becomes `/preview/<slug>/<scenario>` and is picked up by the e2e screenshot, axe, contrast and mobile suites automatically. Large demo data is generated in the browser from a seed, never committed.
- **Bundle budget** case in `packages/react/scripts/bundle-check.mjs` (measured + 20%), plus `forbidden` entries for lazy dependencies.
- **Performance e2e** for data-heavy components: Playwright + `PerformanceObserver("longtask")` on generated fixtures, in chromium and firefox.
- **MCP index:** `pnpm --filter @ctrl-k/lapis-docs mcp-index`, commit `packages/mcp/data/index.json`.
- Run: `pnpm typecheck && pnpm lint && pnpm test:unit && pnpm build && pnpm --filter @ctrl-k/lapis-react size`, then `pnpm --filter @ctrl-k/lapis-docs test:e2e:audits`; update screenshot baselines with `test:visual:update` (runs Chromium in a Linux container; needs Finch, Docker or Podman) and commit them with the change.
- **Manual browser check** with the T3 preview browser on `pnpm dev`: both themes, keyboard-only use, focus visibility, narrow (390 px) width, reduced motion, the largest generated dataset (scroll, search, stream), and that the accessibility tree reads sensibly. Note what you checked in the PR.

## Final parity review

Before opening the draft PR, run the [lapis-parity review](../lapis-parity/SKILL.md) against the full change, including uncommitted work. Follow [the component parity policy](../../../docs/component-parity.md). After the review, address confirmed gaps, regenerate the MCP index if needed and include the review summary and any verification gaps in the PR.

## Phase 6: Draft PR

Open a **draft** PR against `main` (link it with the T3 PR tools). Body in the house style: why (what the consumer had to hand-build), **Decisions** (bulleted, with the reasoning and rejected alternatives), measured tables (performance, bundle, contrast), **Testing** (automated + what was checked by hand), and known limitations / follow-ups. No AI attribution.

Record any follow-up the user asked for (e.g. "when this merges, start a thread in the consuming app") in memory so a later session acts on it.

## Checklists

**Accessibility (WCAG 2.2 AA)**
- Correct role and accessible name; virtualized content uses semantics that survive virtualization (`aria-rowcount`/`aria-rowindex`, `aria-activedescendant` rather than focusing rows that may unmount).
- Every pointer action has a keyboard path; one tab stop for composite widgets; Esc returns focus sensibly; no traps.
- Single-character shortcuts only while focused, and can be turned off/remapped (2.1.4).
- One polite, throttled `role="status"` region for async results; never a live region on a fast stream.
- Colour never the only signal; text 4.5:1, graphics and focus 3:1 in both themes; forced-colours fallback; reduced motion; text zoom 200% and reflow at 320 px; targets ≥ 24 px.
- Automated: axe in unit tests and e2e. Manual: VoiceOver + Safari, NVDA + Firefox/Chrome checklist in the doc.

**Developer experience**
- A correct one-liner with zero config; inputs that match where data comes from (string, array, stream, `Response`, `File`).
- Declarative, serializable config (strings, `RegExp`, plain objects) so it can cross to a worker; compare config by value so inline literals don't restart work; an escape hatch for custom logic (e.g. a custom worker factory).
- Types that steer: mutually exclusive props as unions, string-union action names, typed ref handle.
- `data-slot` / `data-*` state attributes for styling and test queries; render-prop slots instead of forks.
- Dev warnings with the fix (zero height, worker failed + CSP hint, mismatched measurements).
- Testing helper that awaits async settling; SSR renders a meaningful first paint; errors surface via `onError` and in the UI.

**Performance**
- Define the scale target up front (e.g. 5M lines / 600 MB) and measure against it.
- Store large data compactly (bytes + typed-array indexes, not millions of strings/objects).
- Compute instead of measure where possible (row heights from text, not the DOM).
- Batch updates to expensive main-thread operations; cap work per frame; yield in slices.
- Only visible items touch the DOM; cache per-item derived output; paint transient highlights without re-rendering (e.g. CSS Custom Highlight API).
