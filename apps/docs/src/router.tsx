import { createBrowserRouter } from "react-router"

import { DocsLayout } from "@/layouts/docs-layout"
import { PlaygroundFrame } from "@/pages/playground-frame"
import { FRAME_PATH } from "@/playground/protocol"

// Pages are code-split via `lazy`; the layout (header, nav, command menu)
// stays in the entry chunk.
// Rendered while the first matched lazy route loads; avoids a blank-state warning.
const HydrateFallback = () => null

export const router = createBrowserRouter([
  {
    path: "/experiments/a2ui",
    HydrateFallback,
    lazy: () => import("@/pages/a2ui-prototype").then((m) => ({ Component: m.A2uiPrototypePage })),
  },
  {
    // Chrome-free scenario renders for visual regression tests.
    path: "/preview/:slug/:scenarioId",
    HydrateFallback,
    lazy: () => import("@/pages/preview").then((m) => ({ Component: m.PreviewPage })),
  },
  {
    // Test-only page for the LogViewer performance suite. Not in the manifest, so the
    // screenshot, axe and contrast suites skip it. Not linked from the docs.
    path: "/perf/log-viewer",
    HydrateFallback,
    lazy: () => import("@/pages/perf-log-viewer").then((m) => ({ Component: m.PerfLogViewerPage })),
  },
  {
    // The same for Code.
    path: "/perf/code",
    HydrateFallback,
    lazy: () => import("@/pages/perf-code").then((m) => ({ Component: m.PerfCodePage })),
  },
  {
    // Full-screen example apps: their own minimal frame, no docs chrome.
    path: "/examples/:slug",
    HydrateFallback,
    lazy: () => import("@/pages/example-frame").then((m) => ({ Component: m.ExampleFramePage })),
  },
  {
    // Sandboxed playground runtime. main.tsx renders it directly when loaded in
    // its iframe; listed here so the router never treats it as a 404.
    path: FRAME_PATH,
    Component: PlaygroundFrame,
  },
  {
    path: "/",
    Component: DocsLayout,
    HydrateFallback,
    children: [
      { index: true, lazy: () => import("@/pages/home").then((m) => ({ Component: m.HomePage })) },
      { path: "foundations/colors", lazy: () => import("@/pages/colors").then((m) => ({ Component: m.ColorsPage })) },
      { path: "foundations/typography", lazy: () => import("@/pages/typography").then((m) => ({ Component: m.TypographyPage })) },
      { path: "foundations/spacing-and-radius", lazy: () => import("@/pages/foundations/spacing-and-radius").then((m) => ({ Component: m.SpacingAndRadiusPage })) },
      { path: "foundations/elevation", lazy: () => import("@/pages/foundations/elevation").then((m) => ({ Component: m.ElevationPage })) },
      { path: "foundations/motion", lazy: () => import("@/pages/foundations/motion").then((m) => ({ Component: m.MotionPage })) },
      { path: "foundations/iconography", lazy: () => import("@/pages/foundations/iconography").then((m) => ({ Component: m.IconographyPage })) },
      { path: "guides/installation", lazy: () => import("@/pages/guides/installation").then((m) => ({ Component: m.InstallationPage })) },
      { path: "guides/theming", lazy: () => import("@/pages/guides/theming").then((m) => ({ Component: m.ThemingPage })) },
      { path: "guides/forms", lazy: () => import("@/pages/guides/forms").then((m) => ({ Component: m.FormsPage })) },
      { path: "guides/ai", lazy: () => import("@/pages/guides/ai").then((m) => ({ Component: m.AiPage })) },
      { path: "guides/generative-ui", lazy: () => import("@/pages/guides/generative-ui").then((m) => ({ Component: m.GenerativeUiPage })) },
      { path: "guides/accessibility", lazy: () => import("@/pages/guides/accessibility").then((m) => ({ Component: m.AccessibilityPage })) },
      { path: "guides/linting", lazy: () => import("@/pages/guides/linting").then((m) => ({ Component: m.LintingPage })) },
      { path: "guides/mcp", lazy: () => import("@/pages/guides/mcp").then((m) => ({ Component: m.McpPage })) },
      { path: "guides/contributing", lazy: () => import("@/pages/guides/contributing").then((m) => ({ Component: m.ContributingPage })) },
      { path: "examples", lazy: () => import("@/pages/examples").then((m) => ({ Component: m.ExamplesPage })) },
      { path: "playground", lazy: () => import("@/pages/playground").then((m) => ({ Component: m.PlaygroundPage })) },
      { path: "components", lazy: () => import("@/pages/components").then((m) => ({ Component: m.ComponentsPage })) },
      { path: "components/:slug", lazy: () => import("@/pages/component-detail").then((m) => ({ Component: m.ComponentDetailPage })) },
      { path: "*", lazy: () => import("@/pages/not-found").then((m) => ({ Component: m.NotFoundPage })) },
    ],
  },
])
