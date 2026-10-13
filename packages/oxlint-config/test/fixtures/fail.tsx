import { Button } from "@ctrl-k/lapis-react/components/button"

export function Fail() {
  return (
    <div className="space-y-4 bg-blue-500 dark:bg-zinc-900">
      <Button asChild className="p-4">
        Save
      </Button>
      <p style={{ color: "red" }} className="text-[13px]">
        Saved
      </p>
    </div>
  )
}
