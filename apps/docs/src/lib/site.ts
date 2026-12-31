import type { LucideIcon } from "lucide-react"
import {
  AccessibilityIcon,
  AppWindowIcon,
  BotIcon,
  DownloadIcon,
  FileTextIcon,
  FormInputIcon,
  LayersIcon,
  GitPullRequestIcon,
  CodeXmlIcon,
  ListChecksIcon,
  PaintbrushIcon,
  PaletteIcon,
  RulerIcon,
  ShapesIcon,
  SmileIcon,
  SparklesIcon,
  TimerIcon,
  TypeIcon,
} from "lucide-react"

import { EXAMPLES } from "@/examples/meta"

export interface SitePage {
  title: string
  to: string
  icon: LucideIcon
  /** Used for `<meta name="description">` and the command menu. */
  description: string
}

export interface SiteSection {
  title: string
  pages: SitePage[]
  /** Sidebar only: list this section after the component list instead of before it. */
  afterComponents?: boolean
}

/** Static pages, grouped as they appear in the sidebar and the ⌘K menu. */
export const SITE_SECTIONS: SiteSection[] = [
  {
    title: "Getting started",
    pages: [
      {
        title: "Overview",
        to: "/",
        icon: FileTextIcon,
        description: "Lapis: tokens, fonts and accessible React components for ctrl-k products.",
      },
      {
        title: "Installation",
        to: "/guides/installation",
        icon: DownloadIcon,
        description: "Install @ctrl-k/lapis, import the global stylesheet and set up providers.",
      },
      {
        title: "Playground",
        to: "/playground",
        icon: CodeXmlIcon,
        description: "Write and share Lapis code: a live editor with a sandboxed preview and starter templates.",
      },
      {
        title: "Theming",
        to: "/guides/theming",
        icon: PaintbrushIcon,
        description: "How tokens become CSS variables and Tailwind utilities, and how Lapis apps share one theme.",
      },
      {
        title: "Forms",
        to: "/guides/forms",
        icon: FormInputIcon,
        description: "Typed, accessible forms with TanStack Form: useForm, AppField, zod validation, async checks and arrays.",
      },
      {
        title: "AI",
        to: "/guides/ai",
        icon: SparklesIcon,
        description: "Designing AI features: marking AI content, accessible streaming, trust, errors, AI prefill and EU AI Act transparency.",
      },
      {
        title: "Generative UI",
        to: "/guides/generative-ui",
        icon: SparklesIcon,
        description: "Integrate Lapis A2UI surfaces with live page data, agent actions and optional charts.",
      },
      {
        title: "Accessibility",
        to: "/guides/accessibility",
        icon: AccessibilityIcon,
        description: "The accessibility commitments Lapis makes and how they are tested.",
      },
      {
        title: "Linting",
        to: "/guides/linting",
        icon: ListChecksIcon,
        description: "Lint app code against Lapis conventions using Oxlint, @shadcn/lint and @ctrl-k/lapis-oxlint-config.",
      },
      {
        title: "MCP for agents",
        to: "/guides/mcp",
        icon: BotIcon,
        description: "Give coding agents Lapis docs, tokens and usage rules over MCP, and review their code with @ctrl-k/lapis-mcp.",
      },
    ],
  },
  {
    title: "Examples",
    pages: [
      {
        title: "All examples",
        to: "/examples",
        icon: AppWindowIcon,
        description: "Full-screen example apps built with Lapis: dashboard, settings, AI assistant, onboarding and authentication.",
      },
      ...EXAMPLES.map(({ slug, title, icon, description }) => ({ title, to: `/examples/${slug}`, icon, description })),
    ],
  },
  {
    title: "Foundations",
    pages: [
      {
        title: "Colors",
        to: "/foundations/colors",
        icon: PaletteIcon,
        description: "Primitive OKLCH scales and semantic pairs with computed WCAG contrast.",
      },
      {
        title: "Typography",
        to: "/foundations/typography",
        icon: TypeIcon,
        description: "Inter and JetBrains Mono, the eight-step type scale, weights and heading hierarchy.",
      },
      {
        title: "Spacing and radius",
        to: "/foundations/spacing-and-radius",
        icon: RulerIcon,
        description: "The radius scale derived from --radius, squircle corners, the spacing steps in use and control heights.",
      },
      {
        title: "Elevation",
        to: "/foundations/elevation",
        icon: LayersIcon,
        description: "Shadow levels from flat to toast in light and dark, the z-index layers and when to use each.",
      },
      {
        title: "Motion",
        to: "/foundations/motion",
        icon: TimerIcon,
        description: "Duration and easing tokens, and how Lapis respects reduced motion.",
      },
      {
        title: "Iconography",
        to: "/foundations/iconography",
        icon: SmileIcon,
        description: "Lucide icon usage rules and the recommended icon set.",
      },
    ],
  },
  {
    title: "Maintaining Lapis",
    afterComponents: true,
    pages: [
      {
        title: "Contributing",
        to: "/guides/contributing",
        icon: GitPullRequestIcon,
        description: "Add or change a Lapis component: generate it, export it, document it and update the baselines.",
      },
    ],
  },
]

export const COMPONENTS_PAGE: SitePage = {
  title: "All components",
  to: "/components",
  icon: ShapesIcon,
  description: "Browse every Lapis component with live playgrounds, API tables and accessibility notes.",
}

export const SITE_PAGES: SitePage[] = [...SITE_SECTIONS.flatMap((section) => section.pages), COMPONENTS_PAGE]

export function pageMeta(to: string): SitePage | undefined {
  return SITE_PAGES.find((page) => page.to === to)
}
