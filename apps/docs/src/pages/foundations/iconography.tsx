import { Fragment } from "react"
import type { LucideIcon } from "lucide-react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BellIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  EyeIcon,
  FileIcon,
  FilterIcon,
  InfoIcon,
  LoaderCircleIcon,
  MenuIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  Trash2Icon,
  UploadIcon,
  UserIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"
import { Code } from "@ctrl-k/lapis-react/components/code"
import { CopyButton } from "@ctrl-k/lapis-react/components/copy-button"
import { BulletList, DocPage, DocSection, InlineCode } from "@/components/doc-section"
import { PageHeader } from "@/components/page-header"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { pageMeta } from "@/lib/site"

const ICONS: { name: string; icon: LucideIcon; use: string }[] = [
  { name: "PlusIcon", icon: PlusIcon, use: "Create" },
  { name: "PencilIcon", icon: PencilIcon, use: "Edit" },
  { name: "Trash2Icon", icon: Trash2Icon, use: "Delete" },
  { name: "CopyIcon", icon: CopyIcon, use: "Copy" },
  { name: "CheckIcon", icon: CheckIcon, use: "Done, selected" },
  { name: "XIcon", icon: XIcon, use: "Close, clear" },
  { name: "SearchIcon", icon: SearchIcon, use: "Search" },
  { name: "FilterIcon", icon: FilterIcon, use: "Filter" },
  { name: "SettingsIcon", icon: SettingsIcon, use: "Settings" },
  { name: "MenuIcon", icon: MenuIcon, use: "Navigation menu" },
  { name: "MoreHorizontalIcon", icon: MoreHorizontalIcon, use: "More actions" },
  { name: "ChevronDownIcon", icon: ChevronDownIcon, use: "Expand, select" },
  { name: "ChevronRightIcon", icon: ChevronRightIcon, use: "Drill in, breadcrumb" },
  { name: "ArrowLeftIcon", icon: ArrowLeftIcon, use: "Back" },
  { name: "ArrowRightIcon", icon: ArrowRightIcon, use: "Next, continue" },
  { name: "ExternalLinkIcon", icon: ExternalLinkIcon, use: "Opens elsewhere" },
  { name: "DownloadIcon", icon: DownloadIcon, use: "Download" },
  { name: "UploadIcon", icon: UploadIcon, use: "Upload" },
  { name: "FileIcon", icon: FileIcon, use: "Document" },
  { name: "CalendarIcon", icon: CalendarIcon, use: "Date" },
  { name: "UserIcon", icon: UserIcon, use: "Account" },
  { name: "BellIcon", icon: BellIcon, use: "Notifications" },
  { name: "EyeIcon", icon: EyeIcon, use: "Show, preview" },
  { name: "InfoIcon", icon: InfoIcon, use: "Information" },
  { name: "CircleAlertIcon", icon: CircleAlertIcon, use: "Warning, error" },
  { name: "LoaderCircleIcon", icon: LoaderCircleIcon, use: "Loading (prefer Spinner)" },
]

const BUTTON_EXAMPLE = `import { ArrowRightIcon, SearchIcon } from "lucide-react"

<Button>
  <SearchIcon data-icon="inline-start" />
  Search
</Button>

<Button variant="outline">
  Next
  <ArrowRightIcon data-icon="inline-end" />
</Button>

// Icon-only: the button needs an accessible name, and shows it in a tooltip.
<Button variant="ghost" size="icon" aria-label="Delete file">
  <Trash2Icon />
</Button>`

const PROP_EXAMPLE = `// Pass icon components, not string keys.
function StatusBadge({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon />
}

<StatusBadge icon={CheckIcon} />`

export function IconographyPage() {
  const meta = pageMeta("/foundations/iconography")
  useDocumentTitle("Iconography", meta?.description)

  return (
    <DocPage>
      <PageHeader
        eyebrow={<Badge variant="secondary">Foundations</Badge>}
        title="Iconography"
        description={
          <>
            Lapis uses <InlineCode>lucide-react</InlineCode>. Components size and space icons for
            you, so icons stay consistent with the text beside them.
          </>
        }
      />

      <DocSection id="rules" title="Rules">
        <BulletList>
          <li>
            In a <InlineCode>Button</InlineCode>, mark the icon with{" "}
            <InlineCode>data-icon="inline-start"</InlineCode> or{" "}
            <InlineCode>data-icon="inline-end"</InlineCode>. The button adjusts its padding.
          </li>
          <li>
            Don't add sizing classes (<InlineCode>size-4</InlineCode>,{" "}
            <InlineCode>w-4 h-4</InlineCode>) or margins to icons inside components. Buttons, menu
            items, alerts and badges size them through CSS.
          </li>
          <li>
            Pass icons as component objects (<InlineCode>icon={"{CheckIcon}"}</InlineCode>), not as
            string keys into a lookup map.
          </li>
          <li>
            Icon-only buttons, toggles and tabs need an <InlineCode>aria-label</InlineCode>. They
            also show it in a tooltip on hover and focus, so you don't add a{" "}
            <InlineCode>Tooltip</InlineCode>. Wrap an icon-only link in one yourself.
          </li>
          <li>
            Decorative icons next to a text label need nothing extra: lucide renders{" "}
            <InlineCode>aria-hidden="true"</InlineCode> by default.
          </li>
          <li>For loading states, use the <InlineCode>Spinner</InlineCode> component.</li>
        </BulletList>
      </DocSection>

      <DocSection id="in-components" title="In components">
        <Card>
          <CardHeader>
            <CardTitle>
              <h3>Leading, trailing and icon-only</h3>
            </CardTitle>
            <CardDescription>The same icons at every button size, with no classes on the icon.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {(["xs", "sm", "default", "lg"] as const).map((size) => (
              <div key={size} className="flex flex-wrap items-center gap-2">
                <Button size={size}>
                  <SearchIcon data-icon="inline-start" />
                  Search
                </Button>
                <Button size={size} variant="outline">
                  Next
                  <ArrowRightIcon data-icon="inline-end" />
                </Button>
                <Button
                  size={size === "default" ? "icon" : (`icon-${size}` as const)}
                  variant="ghost"
                  aria-label={`Delete (${size})`}
                >
                  <Trash2Icon />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
        <Code code={BUTTON_EXAMPLE} language="tsx" label="Icons in buttons" />
        <Code code={PROP_EXAMPLE} language="tsx" label="Passing icons as props" />
      </DocSection>

      <DocSection
        id="recommended"
        title="Recommended icons"
        description="Reach for these first so the same action looks the same everywhere. Copy the import from any tile."
      >
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="icon-grid">
          {ICONS.map(({ name, icon: Icon, use }) => (
            <li key={name} className="flex">
              <Card size="sm" className="w-full">
                <CardContent className="flex items-start gap-2">
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Icon className="size-5" />
                    <div className="flex min-w-0 flex-col">
                      <span className="font-mono text-xs font-medium wrap-break-word">
                        {/* Long names wrap between words: MoreHorizontal|Icon. */}
                        {name.split(/(?=[A-Z])/).map((word) => (
                          <Fragment key={word}>
                            {word}
                            <wbr />
                          </Fragment>
                        ))}
                      </span>
                      <span className="text-xs text-muted-foreground">{use}</span>
                    </div>
                  </div>
                  <CopyButton
                    value={`import { ${name} } from "lucide-react"`}
                    label={`Copy ${name} import`}
                    className="-mt-1 -mr-1 shrink-0"
                  />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </DocSection>
    </DocPage>
  )
}
