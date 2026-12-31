"use client"

import { useId, type ReactNode } from "react"
import { Badge } from "./badge"
import { Button } from "./button"
import { Card, CardContent } from "./card"
import { Checkbox } from "./checkbox"
import { Input } from "./input"
import { Label } from "./label"
import { Textarea } from "./textarea"

/** A view tree resolved by the host runtime. Keep IDs stable across updates. */
export type A2uiNode = { id: string } & (
  | { component: "Column" | "Row"; children: readonly A2uiNode[] }
  | { component: "Card"; child: A2uiNode }
  | { component: "Text" | "Badge"; text: string }
  | { component: "Button"; label: string; onPress?: () => void }
  | { component: "CheckBox"; label: string; value: boolean; onChange?: (value: boolean) => void }
  | { component: "TextField"; label: string; value: string; multiline?: boolean; maxLength?: number; onChange?: (value: string) => void }
  | { component: "Custom"; content: ReactNode }
)

function SurfaceNode({ node }: { node: A2uiNode }) {
  const fieldId = useId()

  switch (node.component) {
    case "Column":
    case "Row":
      return (
        <div className={node.component === "Row"
          ? "flex min-w-0 flex-wrap items-center gap-2"
          : "flex min-w-0 flex-col items-start gap-3"}
        >
          {node.children.map((child) => <SurfaceNode key={child.id} node={child} />)}
        </div>
      )
    case "Card":
      return <Card className="w-full"><CardContent><SurfaceNode key={node.child.id} node={node.child} /></CardContent></Card>
    case "Text":
      return <p className="min-w-0 wrap-anywhere">{node.text}</p>
    case "Badge":
      return <Badge variant="secondary" className="max-w-full whitespace-normal wrap-anywhere">{node.text}</Badge>
    case "Custom":
      return node.content
    case "CheckBox":
      return (
        <div className="flex min-h-8 items-center gap-3">
          <Checkbox disabled={!node.onChange} id={fieldId} checked={node.value} onCheckedChange={node.onChange} />
          <Label htmlFor={fieldId}>{node.label}</Label>
        </div>
      )
    case "TextField": {
      const Control = node.multiline ? Textarea : Input
      return (
        <div className="grid w-full gap-2">
          <Label htmlFor={fieldId}>{node.label}</Label>
          <Control disabled={!node.onChange} id={fieldId} value={node.value} maxLength={node.maxLength}
            onChange={(event) => node.onChange?.(event.target.value)} />
        </div>
      )
    }
    case "Button":
      return (
        <Button type="button" variant="outline" className="h-auto min-h-8 max-w-full whitespace-normal wrap-anywhere"
          disabled={!node.onPress} onClick={() => node.onPress?.()}>
          {node.label}
        </Button>
      )
  }
}

export function A2uiSurface({ root }: { root: A2uiNode | null }) {
  return root ? <SurfaceNode key={root.id} node={root} /> : null
}
