/** Starter modules for `/playground`. Each must `export default` a component. */
export interface Template {
  id: string
  name: string
  code: string
}

const blank = `import { Button } from "@ctrl-k/lapis"

export default function App() {
  return <Button onClick={() => console.log("Hello from Lapis")}>Say hello</Button>
}
`

const form = `import { z } from "zod"
import { Field, useForm } from "@ctrl-k/lapis"

const schema = z.object({
  name: z.string().min(1, "Enter your name."),
  email: z.email("Enter a valid email address."),
  updates: z.boolean(),
})

export default function App() {
  const form = useForm({
    defaultValues: { name: "", email: "", updates: false },
    validators: { onSubmit: schema },
    onSubmit: async ({ value }) => {
      await new Promise((resolve) => setTimeout(resolve, 600))
      console.log("Submitted", value)
    },
  })

  return (
    <div className="w-full max-w-sm">
      <form.AppForm>
        <form.Form aria-label="Join the beta">
          <form.AppField
            name="name"
            children={(field) => <field.TextField label="Name" autoComplete="name" />}
          />
          <form.AppField
            name="email"
            children={(field) => (
              <field.TextField
                label="Email"
                type="email"
                autoComplete="email"
                description="We'll only use it for beta news."
              />
            )}
          />
          <form.AppField
            name="updates"
            children={(field) => <field.CheckboxField label="Send me product updates" />}
          />
          <Field orientation="horizontal">
            <form.SubmitButton pendingLabel="Joining…">Join the beta</form.SubmitButton>
          </Field>
        </form.Form>
      </form.AppForm>
    </div>
  )
}
`

const dashboard = `import { TrendingUpIcon } from "lucide-react"
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts"
import {
  Badge,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@ctrl-k/lapis"

const data = [
  { month: "Jan", revenue: 18.6 },
  { month: "Feb", revenue: 20.5 },
  { month: "Mar", revenue: 23.7 },
  { month: "Apr", revenue: 21.3 },
  { month: "May", revenue: 26.9 },
  { month: "Jun", revenue: 31.4 },
]

const chartConfig = {
  revenue: { label: "Revenue (k€)", color: "var(--chart-1)" },
} satisfies ChartConfig

export default function App() {
  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardDescription>Revenue, first half of 2026</CardDescription>
        <CardTitle className="text-2xl tabular-nums">€142.4k</CardTitle>
        <CardAction>
          <Badge variant="secondary">
            <TrendingUpIcon data-icon="inline-start" />
            +69%
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} aria-label="Revenue by month, first half of 2026" className="h-56 w-full">
          <BarChart data={data} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
            <Bar dataKey="revenue" fill="var(--color-revenue)" radius={4} maxBarSize={32} />
          </BarChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="text-sm text-muted-foreground">
        Monthly revenue grew from €18.6k in January to €31.4k in June.
      </CardFooter>
    </Card>
  )
}
`

const dialog = `import { useState } from "react"
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  FieldGroup,
  FieldLabel,
  Input,
  toast,
} from "@ctrl-k/lapis"

export default function App() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("Ada Lovelace")

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = new FormData(event.currentTarget).get("name")
    setName(String(next))
    setOpen(false)
    toast.add({ title: "Profile saved", type: "success" })
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-sm text-muted-foreground">Signed in as {name}</p>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger render={<Button variant="outline" />}>Edit profile</DialogTrigger>
        <DialogContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Edit profile</DialogTitle>
              <DialogDescription>Changes are visible to everyone in your workspace.</DialogDescription>
            </DialogHeader>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input id="name" name="name" autoComplete="name" defaultValue={name} required />
              </Field>
            </FieldGroup>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
              <Button type="submit">Save changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
`

const chat = `import { useState } from "react"
import {
  ChatMessage,
  ChatStatus,
  PromptInput,
  PromptInputFooter,
  PromptInputHint,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@ctrl-k/lapis"

type Message = { id: number; role: "user" | "assistant"; text: string }

export default function App() {
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, role: "assistant", text: "Hi! Ask me anything about Lapis." },
  ])
  const [pending, setPending] = useState(false)

  function send(text: string) {
    setMessages((current) => [...current, { id: Date.now(), role: "user", text }])
    setPending(true)
    setTimeout(() => {
      setMessages((current) => [
        ...current,
        { id: Date.now(), role: "assistant", text: \`You said: “\${text}”. This is a canned reply.\` },
      ])
      setPending(false)
    }, 800)
  }

  return (
    <section aria-label="Chat" className="flex w-full max-w-lg flex-col gap-4">
      <div className="flex flex-col gap-4">
        {messages.map((message) => (
          <ChatMessage key={message.id} role={message.role}>
            {message.text}
          </ChatMessage>
        ))}
      </div>
      <ChatStatus status={pending ? "submitted" : messages.length > 1 ? "done" : "idle"} />
      <PromptInput aria-label="Message" status={pending ? "submitted" : "ready"} onSubmit={send}>
        <PromptInputTextarea placeholder="Ask about Lapis…" />
        <PromptInputFooter>
          <PromptInputTools>
            <PromptInputHint />
          </PromptInputTools>
          <PromptInputSubmit />
        </PromptInputFooter>
      </PromptInput>
    </section>
  )
}
`

export const TEMPLATES: Template[] = [
  { id: "blank", name: "Blank", code: blank },
  { id: "form", name: "Form (TanStack)", code: form },
  { id: "dashboard", name: "Dashboard (card + chart)", code: dashboard },
  { id: "dialog", name: "Dialog flow", code: dialog },
  { id: "chat", name: "Chat (AI components)", code: chat },
]

export const DEFAULT_TEMPLATE = TEMPLATES[0]!

export function getTemplate(id: string | null | undefined) {
  return TEMPLATES.find((template) => template.id === id)
}
