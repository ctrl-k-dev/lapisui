import type { LucideIcon } from "lucide-react"
import {
  BotMessageSquareIcon,
  ClipboardListIcon,
  LayoutDashboardIcon,
  LogInIcon,
  SettingsIcon,
} from "lucide-react"
import type { ComponentType } from "react"

/**
 * Full-screen example apps. Each lives in `src/examples/<slug>.tsx` as a
 * self-contained module (imports only from `@ctrl-k/lapis-react`, `react`,
 * `lucide-react`, `recharts`, `@tanstack/react-form` and `zod`) so its raw
 * source runs unchanged in the playground.
 */
export interface ExampleMeta {
  slug: string
  title: string
  description: string
  icon: LucideIcon
  /** Main components, listed on the index card. */
  components: string[]
  load: () => Promise<{ default: ComponentType }>
  source: () => Promise<string>
}

const raw = (m: { default: string }) => m.default

export const EXAMPLES: ExampleMeta[] = [
  {
    slug: "dashboard",
    title: "Dashboard",
    description:
      "An analytics app shell: collapsible sidebar, breadcrumb, command search, KPI cards, two charts and an orders table with selection and pagination.",
    icon: LayoutDashboardIcon,
    components: ["Chart", "Table", "Command", "Sheet", "Breadcrumb", "Tabs", "Empty", "Skeleton"],
    load: () => import("./dashboard"),
    source: () => import("./dashboard.tsx?raw").then(raw),
  },
  {
    slug: "settings",
    title: "Settings",
    description:
      "Account settings in tabs: validated profile form, notification switches, billing plan and a team list with a confirmed danger zone.",
    icon: SettingsIcon,
    components: ["Tabs", "Form", "Switch", "ToggleGroup", "AlertDialog", "Toast"],
    load: () => import("./settings"),
    source: () => import("./settings.tsx?raw").then(raw),
  },
  {
    slug: "assistant",
    title: "AI assistant",
    description:
      "A two-pane assistant: conversation list and a chat with a tool call, an attachment, AI labels, suggestions, Stop and a streaming demo.",
    icon: BotMessageSquareIcon,
    components: ["ChatMessage", "MessageScroller", "PromptInput", "Attachment", "AiLabel", "ChatStatus"],
    load: () => import("./assistant"),
    source: () => import("./assistant.tsx?raw").then(raw),
  },
  {
    slug: "onboarding",
    title: "Onboarding",
    description:
      "A workspace setup questionnaire with branching steps, progress, AI-prefilled answers to verify and a review page.",
    icon: ClipboardListIcon,
    components: ["QuestionnaireForm", "AiPrefillField", "AiNotice", "Form", "Card"],
    load: () => import("./onboarding"),
    source: () => import("./onboarding.tsx?raw").then(raw),
  },
  {
    slug: "auth",
    title: "Authentication",
    description:
      "Sign in, sign up and password reset cards with validation, social sign-in, a server error state and a confirmation.",
    icon: LogInIcon,
    components: ["Card", "Form", "InputGroup", "Separator", "Alert"],
    load: () => import("./auth"),
    source: () => import("./auth.tsx?raw").then(raw),
  },
]

export function getExample(slug: string | undefined): ExampleMeta | undefined {
  return EXAMPLES.find((example) => example.slug === slug)
}
