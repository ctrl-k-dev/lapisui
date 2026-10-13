import { ArrowRightIcon, Maximize2Icon } from "lucide-react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import { ButtonLink } from "@/components/button-link"
import { DocPage } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { EXAMPLES } from "@/examples/meta"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

/** `/examples`: one card per example app, each opening full screen. */
export function ExamplesPage() {
  const meta = pageMeta("/examples")
  useDocumentTitle(meta?.title, meta?.description)

  return (
    <DocPage>
      <PageHeader
        title="Examples"
        description="Complete screens built only from Lapis components and tokens, with deterministic demo data. Open one full screen, switch the theme, or open its source in the playground."
      />
      <ul className="grid gap-4 md:grid-cols-2" data-testid="examples-list">
        {EXAMPLES.map(({ slug, title, description, icon: Icon, components }) => (
          <li key={slug} className="flex">
            <Card className="w-full">
              <CardHeader>
                <Icon aria-hidden="true" className="size-5 text-primary" />
                <CardTitle>
                  <h2>{title}</h2>
                </CardTitle>
                <CardDescription>{description}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul aria-label={`Components in the ${title} example`} className="flex flex-wrap gap-1.5">
                  {components.map((name) => (
                    <li key={name}>
                      <Badge variant="secondary">{name}</Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="mt-auto">
                <ButtonLink to={`/examples/${slug}`} variant="outline" aria-label={`Open full screen: ${title}`}>
                  <Maximize2Icon data-icon="inline-start" />
                  Open full screen
                  <ArrowRightIcon data-icon="inline-end" />
                </ButtonLink>
              </CardFooter>
            </Card>
          </li>
        ))}
      </ul>
    </DocPage>
  )
}
