import { cn } from "./utils"

export function Stack({ dense }: { dense: boolean }) {
  return <div className={cn("space-x-2", dense && `p-2 dark:text-white`)} />
}
