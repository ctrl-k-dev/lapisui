import { SearchIcon, SearchXIcon } from "lucide-react"
import { Link, useSearchParams } from "react-router"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@ctrl-k/lapis-react/components/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@ctrl-k/lapis-react/components/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@ctrl-k/lapis-react/components/input-group"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { registryMeta } from "@/registry/meta"
import type { ComponentMeta } from "@/registry/types"

function matches(doc: ComponentMeta, query: string) {
  if (!query) return true
  const haystack = [doc.name, doc.slug, doc.description, doc.category, ...doc.tags]
    .join(" ")
    .toLowerCase()
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((term) => haystack.includes(term))
}

export function ComponentsPage() {
  useDocumentTitle("Components", pageMeta("/components")?.description)
  const [searchParams, setSearchParams] = useSearchParams()
  const query = searchParams.get("q") ?? ""
  const results = registryMeta.filter((doc) => matches(doc, query.trim()))

  function setQuery(value: string) {
    setSearchParams(value ? { q: value } : {}, { replace: true, preventScrollReset: true })
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6 lg:p-10">
      <PageHeader
        title="Components"
        description={`${registryMeta.length} accessible React components built on Base UI, styled with Lapis tokens.`}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <InputGroup className="sm:max-w-sm">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            placeholder="Filter by name, description or tag…"
            aria-label="Filter components"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            data-testid="component-search"
          />
        </InputGroup>
        <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
          {results.length === registryMeta.length
            ? `${registryMeta.length} components`
            : `${results.length} of ${registryMeta.length} components`}
        </p>
      </div>

      {results.length > 0 ? (
        <ul
          data-testid="component-list"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {results.map((doc) => (
            // The whole card is the link's hit area (`after:inset-0`). Hover and
            // focus rings sit on the list item, which matches the card's radius,
            // so the Card itself keeps its own surface and ring.
            <li
              key={doc.slug}
              className="relative flex rounded-xl transition-shadow hover:ring-1 hover:ring-foreground/25 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50"
            >
              <Card data-testid="component-card" data-slug={doc.slug} className="w-full">
                <CardHeader>
                  <CardTitle>
                    <Link
                      to={`/components/${doc.slug}`}
                      className="outline-none after:absolute after:inset-0 after:content-['']"
                    >
                      {doc.name}
                    </Link>
                  </CardTitle>
                  <CardDescription>
                    <p className="line-clamp-2">{doc.description}</p>
                  </CardDescription>
                </CardHeader>
                <CardFooter className="mt-auto">
                  <Badge variant="secondary">{doc.category}</Badge>
                </CardFooter>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <Empty className="border" data-testid="component-list-empty">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>No components match “{query}”</EmptyTitle>
            <EmptyDescription>Try a different name, or search by category or tag.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => setQuery("")}>
              Clear search
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </div>
  )
}
