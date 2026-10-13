import { Component, type ReactNode } from "react"
import { TriangleAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@ctrl-k/lapis-react/components/alert"

/** Keeps a broken scenario from taking down the whole page. */
export class PreviewErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    if (this.state.error) {
      return (
        <Alert variant="destructive" className="max-w-sm">
          <TriangleAlertIcon />
          <AlertTitle>This preview failed to render</AlertTitle>
          <AlertDescription>{this.state.error.message}</AlertDescription>
        </Alert>
      )
    }
    return this.props.children
  }
}
