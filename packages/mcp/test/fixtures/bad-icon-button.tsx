import { SettingsIcon } from "lucide-react"
import { Button } from "@ctrl-k/lapis"

export function Toolbar() {
  return (
    <Button variant="ghost" size="icon">
      <SettingsIcon />
    </Button>
  )
}
