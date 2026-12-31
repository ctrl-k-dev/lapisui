import { useEffect, useState, type ComponentType, type ReactNode } from "react"
import { BarChart3Icon, BoxIcon, ChevronLeftIcon, ChevronRightIcon, GemIcon, LayoutDashboardIcon, LogOutIcon, MenuIcon, PanelLeftIcon, SearchIcon, SearchXIcon, SettingsIcon, ShoppingCartIcon, TrendingDownIcon, TrendingUpIcon, UserIcon, UsersIcon } from "lucide-react"

import {
  Avatar,
  AvatarFallback,
  Badge,
  BarChart,
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Field,
  FieldLabel,
  Kbd,
  LineChart,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@ctrl-k/lapis"

const NAV: { label: string; icon: ComponentType }[] = [
  { label: "Overview", icon: LayoutDashboardIcon },
  { label: "Orders", icon: ShoppingCartIcon },
  { label: "Products", icon: BoxIcon },
  { label: "Customers", icon: UsersIcon },
  { label: "Reports", icon: BarChart3Icon },
  { label: "Settings", icon: SettingsIcon },
]

const KPIS = [
  { label: "Revenue", value: "$84,320", delta: "+12.4%", up: true, note: "vs. $75,010 in May" },
  { label: "Orders", value: "1,284", delta: "+8.1%", up: true, note: "vs. 1,188 in May" },
  { label: "Conversion", value: "3.42%", delta: "−0.3 pts", up: false, note: "vs. 3.72% in May" },
  { label: "Active customers", value: "9,612", delta: "+4.6%", up: true, note: "vs. 9,190 in May" },
]

const REVENUE = [
  { month: "Jan", online: 41, retail: 22 },
  { month: "Feb", online: 44, retail: 21 },
  { month: "Mar", online: 52, retail: 24 },
  { month: "Apr", online: 49, retail: 27 },
  { month: "May", online: 55, retail: 26 },
  { month: "Jun", online: 61, retail: 29 },
]

const ACTIVE = [
  { week: "W18", web: 6.1, mobile: 3.2 },
  { week: "W19", web: 6.4, mobile: 3.5 },
  { week: "W20", web: 6.2, mobile: 3.9 },
  { week: "W21", web: 6.8, mobile: 4.1 },
  { week: "W22", web: 7.1, mobile: 4.0 },
  { week: "W23", web: 7.0, mobile: 4.6 },
  { week: "W24", web: 7.4, mobile: 4.9 },
]

type Status = "Fulfilled" | "Processing" | "Cancelled"
const CUSTOMERS = ["Olivia Martin", "Jackson Lee", "Isabella Nguyen", "William Kim", "Sofia Davis", "Liam Johnson"]
const STATUSES: Status[] = ["Fulfilled", "Processing", "Fulfilled", "Cancelled", "Fulfilled", "Processing"]
const ORDERS = Array.from({ length: 12 }, (_, i) => ({
  id: `#${3210 + i}`,
  customer: CUSTOMERS[i % CUSTOMERS.length],
  status: STATUSES[(i * 5) % STATUSES.length],
  date: `Jun ${28 - i * 2}`,
  amount: `$${(((i * 37) % 9) * 41 + 89).toFixed(2)}`,
}))
const TABS = ["All", "Fulfilled", "Processing", "Refunded"] as const
const PAGE_SIZE = 5

const statusVariant = (s: Status) => (s === "Fulfilled" ? "default" : s === "Cancelled" ? "outline" : "secondary")

function SidebarNav({ active, onSelect, collapsed = false }: { active: string; onSelect: (label: string) => void; collapsed?: boolean }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {NAV.map(({ label, icon: Icon }) =>
        collapsed ? (
          <Tooltip key={label}>
            <TooltipTrigger render={<Button variant={active === label ? "secondary" : "ghost"} size="icon" aria-label={label} aria-current={active === label ? "page" : undefined} onClick={() => onSelect(label)} />}>
              <Icon />
            </TooltipTrigger>
            <TooltipContent side="inline-end">{label}</TooltipContent>
          </Tooltip>
        ) : (
          <Button key={label} variant={active === label ? "secondary" : "ghost"} className="w-full justify-start" aria-current={active === label ? "page" : undefined} onClick={() => onSelect(label)}>
            <Icon data-icon="inline-start" />
            {label}
          </Button>
        )
      )}
    </nav>
  )
}

/** A chart in a card; a Skeleton of the same size stands in while loading. */
function ChartCard({ title, description, action, loading, children }: { title: string; description: string; action?: ReactNode; loading: boolean; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{loading ? <Skeleton className="h-64 w-full" /> : children}</CardContent>
    </Card>
  )
}

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div className="flex h-14 items-center gap-2 px-3">
      <GemIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
      {!collapsed && <span className="truncate font-heading font-semibold">Northwind</span>}
    </div>
  )
}

export default function DashboardExample() {
  const [active, setActive] = useState("Overview")
  const [collapsed, setCollapsed] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [patterns, setPatterns] = useState(true)
  const [tab, setTab] = useState<string>("All")
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<string[]>([])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setSearchOpen((open) => !open)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const rows = tab === "All" ? ORDERS : ORDERS.filter((o) => o.status === tab)
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const visible = rows.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  const pageIds = visible.map((o) => o.id)
  const pageSelected = pageIds.filter((id) => selected.includes(id)).length
  const go = (label: string) => {
    setActive(label)
    setMenuOpen(false)
    setSearchOpen(false)
  }

  return (
    <div className="flex min-h-full bg-background">
      <aside data-collapsed={collapsed || undefined} className="hidden w-60 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground data-collapsed:w-14 lg:flex">
        <div className="sticky top-0 flex flex-col">
          <Brand collapsed={collapsed} />
          <div className="flex flex-col gap-1 p-2">
            <SidebarNav active={active} onSelect={go} collapsed={collapsed} />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-2 border-b px-3 sm:px-4">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" />}>
              <MenuIcon />
            </SheetTrigger>
            <SheetContent side="left" className="w-72">
              <SheetHeader>
                <SheetTitle>Northwind</SheetTitle>
                <SheetDescription>Store analytics</SheetDescription>
              </SheetHeader>
              <div className="px-5">
                <SidebarNav active={active} onSelect={go} />
              </div>
            </SheetContent>
          </Sheet>
          <Button variant="ghost" size="icon" className="hidden lg:inline-flex" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-pressed={collapsed} onClick={() => setCollapsed((c) => !c)}>
            <PanelLeftIcon />
          </Button>
          <Separator orientation="vertical" className="my-4" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList>
              <BreadcrumbItem className="hidden sm:inline-flex">
                <BreadcrumbLink render={<button type="button" onClick={() => go("Overview")} />}>Northwind</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>{active}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ms-auto flex items-center gap-2">
            <Button variant="outline" onClick={() => setSearchOpen(true)} aria-label="Search">
              <SearchIcon data-icon="inline-start" />
              <span className="hidden md:inline">Search…</span>
              <Kbd className="hidden md:inline-flex">⌘K</Kbd>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Account menu" />}>
                <Avatar size="sm">
                  <AvatarFallback>OM</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>olivia@northwind.shop</DropdownMenuLabel>
                  <DropdownMenuItem onClick={() => go("Settings")}>
                    <UserIcon />
                    Profile
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => go("Settings")}>
                    <SettingsIcon />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem>
                    <LogOutIcon />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <CommandDialog open={searchOpen} onOpenChange={setSearchOpen} title="Search Northwind" description="Jump to a page">
          <CommandInput placeholder="Search pages…" />
          <CommandList>
            <CommandEmpty>No results.</CommandEmpty>
            <CommandGroup heading="Pages">
              {NAV.map(({ label, icon: Icon }) => (
                <CommandItem key={label} onSelect={() => go(label)}>
                  <Icon />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </CommandDialog>

        <div className="flex flex-col gap-8 p-5 lg:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h1 className="font-heading text-2xl font-semibold tracking-tight">{active}</h1>
              <p className="text-sm text-muted-foreground">June 2026 · all stores</p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Field orientation="horizontal" className="w-auto">
                <Switch id="dashboard-loading" checked={loading} onCheckedChange={setLoading} />
                <FieldLabel htmlFor="dashboard-loading">Loading state</FieldLabel>
              </Field>
            </div>
          </div>

          <section aria-label="Key metrics" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {KPIS.map((kpi) => (
              <Card key={kpi.label}>
                <CardHeader>
                  <CardDescription>{kpi.label}</CardDescription>
                  <CardAction>
                    {loading ? (
                      <Skeleton className="h-5 w-14" />
                    ) : (
                      <Badge variant={kpi.up ? "success" : "destructive"}>
                        {kpi.up ? <TrendingUpIcon data-icon="inline-start" /> : <TrendingDownIcon data-icon="inline-start" />}
                        {kpi.delta}
                      </Badge>
                    )}
                  </CardAction>
                </CardHeader>
                <CardContent className="flex flex-col gap-1">
                  {loading ? <Skeleton className="h-8 w-28" /> : <p className="font-heading text-2xl font-semibold tabular-nums">{kpi.value}</p>}
                  <p className="text-xs text-muted-foreground">{kpi.note}</p>
                </CardContent>
              </Card>
            ))}
          </section>

          <div className="grid gap-5 xl:grid-cols-2">
            <ChartCard
              title="Revenue by channel"
              description="Thousands of dollars, January to June. Online grew from $41K to $61K."
              loading={loading}
              action={
                <Field orientation="horizontal" className="w-auto">
                  <Switch id="dashboard-patterns" checked={patterns} onCheckedChange={setPatterns} />
                  <FieldLabel htmlFor="dashboard-patterns">Patterns</FieldLabel>
                </Field>
              }
            >
              <BarChart
                aria-label="Revenue by channel"
                data={REVENUE}
                category="month"
                series={[{ key: "online", label: "Online" }, { key: "retail", label: "Retail" }]}
                valueFormat={(v) => `$${v}K`}
                patterns={patterns}
              />
            </ChartCard>
            <ChartCard title="Weekly active customers" description="Thousands, weeks 18 to 24. Mobile rose from 3.2K to 4.9K." loading={loading}>
              <LineChart
                aria-label="Weekly active customers"
                data={ACTIVE}
                category="week"
                series={[{ key: "web", label: "Web" }, { key: "mobile", label: "Mobile app" }]}
              />
            </ChartCard>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Recent orders</h2>
              </CardTitle>
              <CardDescription>{selected.length > 0 ? `${selected.length} selected` : "Select orders to export or refund them."}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <Tabs value={tab} onValueChange={(value) => { setTab(value as string); setPage(0) }}>
                <TabsList aria-label="Filter orders by status" className="max-sm:flex-wrap max-sm:group-data-horizontal/tabs:h-auto">
                  {TABS.map((t) => (
                    <TabsTrigger key={t} value={t} className="max-sm:h-7">{t}</TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              {rows.length === 0 ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <SearchXIcon />
                    </EmptyMedia>
                    <EmptyTitle>No {tab.toLowerCase()} orders</EmptyTitle>
                    <EmptyDescription>Nothing matches this filter in June. Try another status.</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <Table>
                  <TableCaption className="sr-only">{tab} orders, page {page + 1} of {pages}</TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">
                        <Checkbox
                          aria-label="Select all orders on this page"
                          checked={pageSelected === pageIds.length}
                          indeterminate={pageSelected > 0 && pageSelected < pageIds.length}
                          onCheckedChange={(checked) => setSelected((prev) => (checked ? [...new Set([...prev, ...pageIds])] : prev.filter((id) => !pageIds.includes(id))))}
                        />
                      </TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((o) => {
                      const isSelected = selected.includes(o.id)
                      return (
                        <TableRow key={o.id} data-state={isSelected ? "selected" : undefined}>
                          <TableCell>
                            <Checkbox aria-label={`Select order ${o.id}`} checked={isSelected} onCheckedChange={(checked) => setSelected((prev) => (checked ? [...prev, o.id] : prev.filter((id) => id !== o.id)))} />
                          </TableCell>
                          <TableCell className="font-medium">{o.id}</TableCell>
                          <TableCell>{loading ? <Skeleton className="h-4 w-28" /> : o.customer}</TableCell>
                          <TableCell>
                            <Badge variant={statusVariant(o.status)}>{o.status}</Badge>
                          </TableCell>
                          <TableCell>{o.date}</TableCell>
                          <TableCell className="text-right tabular-nums">{o.amount}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
            {/* Stays mounted with no rows, so the live region can announce the empty result. */}
            <CardFooter className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {rows.length > 0 ? `${page * PAGE_SIZE + 1}–${page * PAGE_SIZE + visible.length} of ${rows.length} orders` : `0 ${tab.toLowerCase()} orders`}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeftIcon data-icon="inline-start" />
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
                  Next
                  <ChevronRightIcon data-icon="inline-end" />
                </Button>
              </div>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  )
}
