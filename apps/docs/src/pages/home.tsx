import { ArrowRightIcon, PaletteIcon, ShapesIcon, SparklesIcon, TypeIcon } from "lucide-react"
import { useId } from "react"
import { Link } from "react-router"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"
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
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@ctrl-k/lapis-react/components/field"
import { Input } from "@ctrl-k/lapis-react/components/input"
import { Switch } from "@ctrl-k/lapis-react/components/switch"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { registry } from "@/registry"

const SECTIONS = [
  {
    title: "Components",
    description: `${registry.length} components with live playgrounds, API tables and accessibility notes.`,
    to: "/components",
    icon: ShapesIcon,
  },
  {
    title: "Colors",
    description: "Primitive OKLCH scales and semantic pairs with computed WCAG contrast.",
    to: "/foundations/colors",
    icon: PaletteIcon,
  },
  {
    title: "Typography",
    description: "Font families, the type scale and weights.",
    to: "/foundations/typography",
    icon: TypeIcon,
  },
]

export function HomePage() {
  useDocumentTitle()
  const emailId = useId()
  const updatesId = useId()

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 p-6 lg:p-10">
      <PageHeader
        eyebrow={<Badge variant="secondary">v0 · Base UI + Tailwind v4</Badge>}
        title="Lapis design system"
        description="Tokens, fonts and accessible React components for ctrl-k products. Every page on this site is built with the components it documents."
      >
        <div className="flex flex-wrap gap-2 pt-2">
          <Button nativeButton={false} render={<Link to="/components" />}>
            Browse components
            <ArrowRightIcon data-icon="inline-end" />
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link to="/foundations/colors" />}>
            Foundations
          </Button>
        </div>
      </PageHeader>

      <section aria-labelledby="explore-heading" className="flex flex-col gap-4">
        <h2 id="explore-heading" className="font-heading text-xl font-semibold tracking-tight">
          Explore
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {SECTIONS.map(({ title, description, to, icon: Icon }) => (
            <li key={to} className="flex">
              <Card className="relative w-full transition-shadow hover:ring-foreground/25 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
                    <Link
                      to={to}
                      className="outline-none after:absolute after:inset-0 after:content-['']"
                    >
                      {title}
                    </Link>
                  </CardTitle>
                  <CardDescription>{description}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="showcase-heading" className="flex flex-col gap-4">
        <h2 id="showcase-heading" className="font-heading text-xl font-semibold tracking-tight">
          At a glance
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Stay in the loop</CardTitle>
              <CardDescription>Forms compose Field, Input and Switch.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor={emailId}>Email</FieldLabel>
                  <Input id={emailId} type="email" placeholder="you@example.com" />
                </Field>
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldLabel htmlFor={updatesId}>Product updates</FieldLabel>
                    <FieldDescription>One email a month, no spam.</FieldDescription>
                  </FieldContent>
                  <Switch id={updatesId} defaultChecked />
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="gap-2">
              <Button>Subscribe</Button>
              <Button variant="ghost">Not now</Button>
            </CardFooter>
          </Card>
          <div className="flex flex-col gap-4">
            <Alert>
              <SparklesIcon />
              <AlertTitle>Accessible by default</AlertTitle>
              <AlertDescription>
                Keyboard support, focus management and ARIA wiring come from Base UI. Every
                component page lists its keyboard map and WCAG notes.
              </AlertDescription>
            </Alert>
            <Card>
              <CardHeader>
                <CardTitle>Variants</CardTitle>
                <CardDescription>Built-in variants instead of one-off styles.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <Button>Default</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="destructive">Destructive</Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge>Default</Badge>
                  <Badge variant="secondary">Secondary</Badge>
                  <Badge variant="outline">Outline</Badge>
                  <Badge variant="destructive">Destructive</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  )
}
