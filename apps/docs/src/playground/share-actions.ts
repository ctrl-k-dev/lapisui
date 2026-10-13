import { toast } from "@ctrl-k/lapis-react/components/toast"
import { ShareError, shareUrl, type ShareState } from "@/lib/share"

/** Builds the share URL, copies it and confirms with a toast. Returns the URL. */
export async function copyShareLink(path: string, state: ShareState): Promise<string | null> {
  let url: string
  try {
    url = shareUrl(path, state)
  } catch (error) {
    toast.add({
      title: "Couldn't create a link",
      description: error instanceof ShareError ? error.message : "Something went wrong.",
      type: "error",
    })
    return null
  }
  try {
    await navigator.clipboard.writeText(url)
    toast.add({ title: "Link copied", type: "success" })
  } catch {
    toast.add({ title: "Couldn't copy the link", description: "Your browser blocked clipboard access.", type: "error" })
  }
  return url
}

export function downloadFile(name: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: "text/plain;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
