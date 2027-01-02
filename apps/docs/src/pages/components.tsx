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
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"
import { ComponentThumbnail } from "@/components/component-thumbnail"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"
import { registryMeta } from "@/registry/meta"
import { CATEGORIES, type Category, type ComponentMeta } from "@/registry/types"

/** Value of the "All" toggle; it maps to "no category" in the URL. */
const ALL = "all"

const categoryCounts = new Map<Category, number>(
  CATEGORIES.map((category) => [
    category,
    registryMeta.filter((doc) => doc.category === category).length,
  ])
)

function parseCategory(value: string | null): Category | null {
  return CATEGORIES.find((category) => category === value) ?? null
}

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
  const category = parseCategory(searchParams.get("category"))
  const results = registryMeta.filter(
    (doc) => (!category || doc.category === category) && matches(doc, query.trim())
  )

  function updateParams(next: { q?: string; category?: Category | null }) {
    const params = new URLSearchParams(searchParams)
    if (next.q !== undefined) {
      if (next.q) params.set("q", next.q)
      else params.delete("q")
    }
    if (next.category !== undefined) {
      if (next.category) params.set("category", next.category)
      else params.delete("category")
    }
    setSearchParams(params, { replace: true, preventScrollReset: true })
  }

  const setQuery = (value: string) => updateParams({ q: value })
  const setCategory = (value: Category | null) => updateParams({ category: value })

  const trimmedQuery = query.trim()
  const emptyTitle = trimmedQuery
    ? category
      ? `No ${category} components match “${trimmedQuery}”`
      : `No components match “${trimmedQuery}”`
    : category
      ? `No ${category} components`
      : "No components"

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6 lg:p-10">
      <PageHeader
        title="Components"
        description={`${registryMeta.length} accessible React components styled with Lapis tokens.`}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <InputGroup className="sm:max-w-sm">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            autoFocus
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

      <ToggleGroup
        aria-label="Filter by category"
        data-testid="component-category-filter"
        variant="outline"
        size="sm"
        className="w-full flex-wrap"
        value={[category ?? ALL]}
        onValueChange={(value) => setCategory(parseCategory(value[0] ?? null))}
      >
        <ToggleGroupItem value={ALL}>
          All
          <span className="text-muted-foreground tabular-nums">{registryMeta.length}</span>
        </ToggleGroupItem>
        {CATEGORIES.map((name) => (
          <ToggleGroupItem key={name} value={name}>
            {name}
            <span className="text-muted-foreground tabular-nums">{categoryCounts.get(name)}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {results.length > 0 ? (
        <ul
          data-testid="component-list"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {results.map((doc) => (
            // The whole card is the link's hit area (`after:inset-0`). Hover and
            // focus rings sit on the list item, which matches the card's radius,
            // so the Card itself keeps its own surface and ring. The thumbnail is
            // inert and ignores the pointer, so clicks on it reach the link.
            <li
              key={doc.slug}
              className="relative flex rounded-xl transition-shadow hover:ring-1 hover:ring-foreground/25 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/75"
            >
              <Card data-testid="component-card" data-slug={doc.slug} className="w-full">
                <ComponentThumbnail slug={doc.slug} />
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
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>
              {category
                ? "Try a different search, or show components from every category."
                : "Try a different name, or search by category or tag."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={() => updateParams({ q: "", category: null })}>
              {category ? "Clear filters" : "Clear search"}
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </div>
  )
}
