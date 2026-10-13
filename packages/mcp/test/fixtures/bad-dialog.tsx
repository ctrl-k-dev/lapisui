import { Button, Dialog, DialogContent, DialogTrigger } from "@ctrl-k/lapis"

export function Confirm() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>Delete</DialogTrigger>
      <DialogContent>
        <p>Are you sure?</p>
      </DialogContent>
    </Dialog>
  )
}
