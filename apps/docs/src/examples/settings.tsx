import { useState } from "react"
import { CreditCardIcon, MailIcon, TriangleAlertIcon, UserPlusIcon } from "lucide-react"
import { z } from "zod"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogTitle, AlertDialogTrigger } from "@ctrl-k/lapis-react/components/alert-dialog"
import { Avatar, AvatarFallback } from "@ctrl-k/lapis-react/components/avatar"
import { Badge } from "@ctrl-k/lapis-react/components/badge"
import { Button } from "@ctrl-k/lapis-react/components/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@ctrl-k/lapis-react/components/card"
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@ctrl-k/lapis-react/components/field"
import { useForm } from "@ctrl-k/lapis-react/components/form"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@ctrl-k/lapis-react/components/input-group"
import { Progress, ProgressLabel, ProgressValue } from "@ctrl-k/lapis-react/components/progress"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@ctrl-k/lapis-react/components/select"
import { Separator } from "@ctrl-k/lapis-react/components/separator"
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@ctrl-k/lapis-react/components/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@ctrl-k/lapis-react/components/tabs"
import { toast } from "@ctrl-k/lapis-react/components/toast"
import { ToggleGroup, ToggleGroupItem } from "@ctrl-k/lapis-react/components/toggle-group"

const TIMEZONES = [
  { value: "europe-berlin", label: "Berlin (UTC+2)" },
  { value: "europe-london", label: "London (UTC+1)" },
  { value: "america-new-york", label: "New York (UTC−4)" },
  { value: "asia-tokyo", label: "Tokyo (UTC+9)" },
]

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name (at least 2 characters)."),
  email: z.email("Enter a valid email address, like name@example.com."),
  timezone: z.string().min(1, "Choose your timezone."),
  bio: z.string().max(160, "Keep your bio under 160 characters."),
})

const ROLES = [
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "member", label: "Member" },
]
const MEMBERS = [
  { name: "Olivia Martin", email: "olivia@northwind.shop", role: "owner" },
  { name: "Jackson Lee", email: "jackson@northwind.shop", role: "admin" },
  { name: "Isabella Nguyen", email: "isabella@northwind.shop", role: "member" },
]
const INVOICES = [
  { id: "INV-2026-06", date: "Jun 1, 2026", amount: "$490.00" },
  { id: "INV-2026-05", date: "May 1, 2026", amount: "$490.00" },
  { id: "INV-2026-04", date: "Apr 1, 2026", amount: "$441.00" },
]

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const initials = (name: string) => name.split(" ").map((part) => part[0]).join("")

function ProfileTab() {
  const form = useForm({
    defaultValues: { name: "Olivia Martin", email: "olivia@northwind.shop", timezone: "europe-berlin", bio: "Runs the Northwind web store." },
    validators: { onSubmit: profileSchema },
    onSubmit: async () => {
      await wait(400)
      toast.add({ title: "Profile saved", description: "Your changes are live.", type: "success" })
    },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>How you appear to your team and in receipts.</CardDescription>
      </CardHeader>
      <CardContent>
        <form.AppForm>
          <form.Form aria-label="Profile">
            <form.AppField name="name">{(field) => <field.TextField label="Full name" autoComplete="name" />}</form.AppField>
            <form.AppField name="email">{(field) => <field.TextField label="Email" type="email" autoComplete="email" description="Used for sign-in and receipts." />}</form.AppField>
            <form.AppField name="timezone">{(field) => <field.SelectField label="Timezone" options={TIMEZONES} />}</form.AppField>
            <form.AppField name="bio">{(field) => <field.TextareaField label="Bio" rows={3} description="Up to 160 characters." />}</form.AppField>
            <Field orientation="horizontal">
              <form.SubmitButton pendingLabel="Saving…">Save profile</form.SubmitButton>
            </Field>
          </form.Form>
        </form.AppForm>
      </CardContent>
    </Card>
  )
}

function NotificationsTab() {
  const form = useForm({
    defaultValues: { orders: true, digest: "weekly", product: false, security: true },
    onSubmit: async () => {
      await wait(300)
      toast.add({ title: "Notification preferences saved", type: "success" })
    },
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>Choose what we email you about.</CardDescription>
      </CardHeader>
      <CardContent>
        <form.AppForm>
          <form.Form aria-label="Notifications">
            <form.AppField name="orders">{(field) => <field.SwitchField label="New orders" description="An email for every order over $500." />}</form.AppField>
            <form.AppField
              name="digest">
              {(field) => (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle id="digest-label">Sales digest</FieldTitle>
                    <FieldDescription>A summary of revenue and top products.</FieldDescription>
                  </FieldContent>
                  <ToggleGroup aria-labelledby="digest-label" variant="outline" size="sm" value={[field.state.value]} onValueChange={(value) => value[0] && field.handleChange(value[0] as string)}>
                    <ToggleGroupItem value="daily">Daily</ToggleGroupItem>
                    <ToggleGroupItem value="weekly">Weekly</ToggleGroupItem>
                    <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
                  </ToggleGroup>
                </Field>
              )}
            </form.AppField>
            <form.AppField name="product">{(field) => <field.SwitchField label="Product news" description="New features, at most once a month." />}</form.AppField>
            <form.AppField name="security">{(field) => <field.SwitchField label="Security alerts" description="Required for owners: new sign-ins and API keys." disabled />}</form.AppField>
            <Field orientation="horizontal">
              <form.SubmitButton pendingLabel="Saving…">Save preferences</form.SubmitButton>
            </Field>
          </form.Form>
        </form.AppForm>
      </CardContent>
    </Card>
  )
}

function BillingTab() {
  const [cycle, setCycle] = useState("monthly")
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Team plan</CardTitle>
          <CardDescription>{cycle === "yearly" ? "$4,700 per year, saving 20%" : "$490 per month"}, renews on July 1, 2026.</CardDescription>
          <CardAction>
            <Badge variant="secondary">Current plan</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <Field orientation="horizontal">
            <FieldTitle id="cycle-label">Billing cycle</FieldTitle>
            <ToggleGroup aria-labelledby="cycle-label" variant="outline" size="sm" value={[cycle]} onValueChange={(value) => value[0] && setCycle(value[0] as string)}>
              <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
              <ToggleGroupItem value="yearly">Yearly</ToggleGroupItem>
            </ToggleGroup>
          </Field>
          <Progress value={80}>
            <ProgressLabel>Seats used: 8 of 10</ProgressLabel>
            <ProgressValue />
          </Progress>
          <Separator />
          <div className="flex items-center gap-3 text-sm">
            <CreditCardIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            <span>Visa ending in 4242 · expires 08/28</span>
          </div>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2">
          <Button>Upgrade to Business</Button>
          <Button variant="outline">Update card</Button>
        </CardFooter>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
          <CardDescription>Download receipts for your records.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableCaption className="sr-only">Invoices from the last three months</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {INVOICES.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell className="font-medium">{invoice.id}</TableCell>
                  <TableCell>{invoice.date}</TableCell>
                  <TableCell>
                    <Badge variant="outline">Paid</Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{invoice.amount}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}

function TeamTab() {
  const [invite, setInvite] = useState("")
  return (
    <Card>
      <CardHeader>
        <CardTitle>Team</CardTitle>
        <CardDescription>3 members · 7 seats left on your plan.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!invite.trim()) return
            toast.add({ title: "Invitation sent", description: `We emailed ${invite.trim()}.`, type: "success" })
            setInvite("")
          }}
        >
          <FieldLabel htmlFor="invite-email">Invite by email</FieldLabel>
          <InputGroup>
            <InputGroupAddon>
              <MailIcon />
            </InputGroupAddon>
            <InputGroupInput id="invite-email" type="email" placeholder="name@example.com" value={invite} onChange={(event) => setInvite(event.target.value)} />
            <InputGroupAddon align="inline-end">
              <InputGroupButton type="submit" variant="default">
                <UserPlusIcon data-icon="inline-start" />
                Invite
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </form>
        <ul aria-label="Members" className="flex flex-col divide-y rounded-lg border">
          {MEMBERS.map((member) => (
            <li key={member.email} className="flex flex-wrap items-center gap-3 p-3">
              <Avatar>
                <AvatarFallback>{initials(member.name)}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{member.name}</span>
                <span className="truncate text-xs text-muted-foreground">{member.email}</span>
              </div>
              <Select items={ROLES} defaultValue={member.role} disabled={member.role === "owner"}>
                <SelectTrigger aria-label={`Role for ${member.name}`} className="w-28">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {ROLES.map((role) => (
                      <SelectItem key={role.value} value={role.value}>
                        {role.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function DangerZone() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Danger zone</CardTitle>
        <CardDescription>Deleting your account removes your profile and signs you out everywhere. Store data stays with the workspace.</CardDescription>
      </CardHeader>
      <CardFooter>
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="outline" />}>Delete account</AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia>
                <TriangleAlertIcon />
              </AlertDialogMedia>
              <AlertDialogTitle>Delete your account?</AlertDialogTitle>
              <AlertDialogDescription>This can't be undone. You'll lose access to Northwind and your saved reports.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep account</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => toast.add({ title: "Account scheduled for deletion", description: "You have 14 days to change your mind.", type: "warning" })}>
                Delete account
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  )
}

export default function SettingsExample() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:py-10">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your profile, notifications, billing and team.</p>
      </div>
      <Tabs defaultValue="profile">
        <TabsList aria-label="Settings sections">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
        </TabsList>
        <TabsContent value="profile">
          <div className="flex flex-col gap-6">
            <ProfileTab />
            <DangerZone />
          </div>
        </TabsContent>
        <TabsContent value="notifications">
          <NotificationsTab />
        </TabsContent>
        <TabsContent value="billing">
          <BillingTab />
        </TabsContent>
        <TabsContent value="team">
          <TeamTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
