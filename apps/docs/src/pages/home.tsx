import type { LucideIcon } from "lucide-react"
import {
  AccessibilityIcon,
  AppWindowIcon,
  ArrowRightIcon,
  CameraIcon,
  PaletteIcon,
  SlidersHorizontalIcon,
} from "lucide-react"
import { useId } from "react"

import { Avatar, AvatarFallback, AvatarGroup } from "@ctrl-k/lapis-react/components/avatar"
import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import { Checkbox } from "@ctrl-k/lapis-react/components/checkbox"
import { Field, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { Kbd, KbdGroup } from "@ctrl-k/lapis-react/components/kbd"
import { Progress, ProgressLabel, ProgressValue } from "@ctrl-k/lapis-react/components/progress"
import { Spinner } from "@ctrl-k/lapis-react/components/spinner"
import { Switch } from "@ctrl-k/lapis-react/components/switch"
import { ButtonLink } from "@/components/button-link"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { registryMeta } from "@/registry/meta"

const FEATURES: { title: string; description: string; to: string; cta: string; icon: LucideIcon }[] = [
  {
    title: "Tokens",
    description:
      "Color, type, radius and motion as DTCG tokens, built into CSS variables and a typed JS tree. Semantic roles switch with the theme.",
    to: "/foundations/colors",
    cta: "Explore foundations",
    icon: PaletteIcon,
  },
  {
    title: "Accessible by default",
    description:
      "Base UI handles keyboard, focus and ARIA. Every token pair is contrast-tested and every component page documents its keyboard map.",
    to: "/guides/accessibility",
    cta: "Read the commitments",
    icon: AccessibilityIcon,
  },
  {
    title: "Visual regression tested",
    description:
      "Each documented scenario is screenshotted and scanned with axe in light and dark, on every pull request.",
    to: "/guides/contributing",
    cta: "See how it works",
    icon: CameraIcon,
  },
  {
    title: "Playground",
    description: `${registryMeta.length} components with live controls, generated code, API tables and examples you can copy.`,
    to: "/components",
    cta: "Open the playground",
    icon: SlidersHorizontalIcon,
  },
  {
    title: "Examples",
    description: "Full-screen apps built only from Lapis: a dashboard, settings, an AI assistant, onboarding and sign-in.",
    to: "/examples",
    cta: "Browse examples",
    icon: AppWindowIcon,
  },
]

function Specimens() {
  const emailId = useId()
  const notifyId = useId()
  const termsId = useId()

  return (
    <Card>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Deploy</Button>
          <Button variant="secondary">Preview</Button>
          <Button variant="outline">Share</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="outline" disabled>
            <Spinner data-icon="inline-start" />
            Saving
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Live</Badge>
            <Badge variant="secondary">Beta</Badge>
            <Badge variant="outline">v0.0.0</Badge>
            <Badge variant="destructive">Failed</Badge>
          </div>
          <Field orientation="horizontal" className="w-auto">
            <Switch id={notifyId} defaultChecked />
            <FieldLabel htmlFor={notifyId}>Notify me</FieldLabel>
          </Field>
          <Field orientation="horizontal" className="w-auto">
            <Checkbox id={termsId} defaultChecked />
            <FieldLabel htmlFor={termsId}>Accept terms</FieldLabel>
          </Field>
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>K</Kbd>
          </KbdGroup>
        </div>
        <div className="grid items-end gap-4 sm:grid-cols-[1fr_1fr_auto]">
          <Field>
            <FieldLabel htmlFor={emailId}>Work email</FieldLabel>
            <Input id={emailId} type="email" autoComplete="email" placeholder="you@company.com" />
          </Field>
          <Progress value={64}>
            <ProgressLabel>Uploading assets</ProgressLabel>
            <ProgressValue />
          </Progress>
          <AvatarGroup>
            <Avatar>
              <AvatarFallback>KZ</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>AL</AvatarFallback>
            </Avatar>
            <Avatar>
              <AvatarFallback>MR</AvatarFallback>
            </Avatar>
          </AvatarGroup>
        </div>
      </CardContent>
    </Card>
  )
}

export function HomePage() {
  useDocumentTitle(undefined, pageMeta("/")?.description)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 p-6 lg:p-10">
      <section aria-labelledby="hero-heading" className="flex flex-col items-start gap-6 pt-6 lg:pt-12">
        <Badge variant="secondary">Base UI · Tailwind CSS v4 · React 19</Badge>
        <div className="flex flex-col gap-4">
          <h1
            id="hero-heading"
            className="max-w-3xl font-heading text-4xl font-semibold tracking-tight text-balance"
          >
            Lapis, the design system for ctrl-k products
          </h1>
          <p className="max-w-2xl text-lg text-pretty text-muted-foreground">
            Tokens, fonts and accessible React components focused on clarity and typography. Every
            page on this site is built with the components it documents.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/guides/installation" size="lg">
            Get started
            <ArrowRightIcon data-icon="inline-end" />
          </ButtonLink>
          <ButtonLink to="/components" size="lg" variant="outline">
            Browse components
          </ButtonLink>
        </div>
      </section>

      <section aria-labelledby="features-heading" className="flex flex-col gap-4">
        <h2 id="features-heading" className="sr-only">
          Features
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ title, description, to, cta, icon: Icon }) => (
            <li key={title} className="flex">
              <Card className="w-full">
                <CardHeader>
                  <Icon aria-hidden="true" className="size-5 text-primary" />
                  <CardTitle>
                    <h3>{title}</h3>
                  </CardTitle>
                  <CardDescription>{description}</CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <ButtonLink to={to} variant="link" className="px-0" aria-label={`${cta}: ${title}`}>
                    {cta}
                    <ArrowRightIcon data-icon="inline-end" />
                  </ButtonLink>
                </CardFooter>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="specimen-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="specimen-heading" className="font-heading text-xl font-semibold tracking-tight">
            Live specimens
          </h2>
          <p className="text-sm text-muted-foreground">
            Real components, not screenshots. Toggle the theme (or press{" "}
            <Kbd>D</Kbd>) to see dark mode.
          </p>
        </div>
        <Specimens />
      </section>
    </div>
  )
}
