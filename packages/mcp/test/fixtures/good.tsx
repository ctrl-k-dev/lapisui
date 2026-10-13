import { useState } from "react"
import { SettingsIcon, Trash2Icon } from "lucide-react"
import {
  Button,
  Dialog,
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
  Spinner,
} from "@ctrl-k/lapis"

export function EditProfile({ onDelete }: { onDelete: () => Promise<void> }) {
  const [name, setName] = useState("")
  const [deleting, setDeleting] = useState(false)

  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>Edit profile</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Change how your name appears to your team.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <Input id="name" value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
        </FieldGroup>
        <DialogFooter className="flex gap-2">
          <Button variant="ghost" size="icon" aria-label="Profile settings">
            <SettingsIcon />
          </Button>
          <Button
            variant="destructive"
            disabled={deleting}
            onClick={async () => {
              setDeleting(true)
              await onDelete()
              setDeleting(false)
            }}
          >
            {deleting ? <Spinner data-icon="inline-start" /> : <Trash2Icon data-icon="inline-start" />}
            Delete account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
