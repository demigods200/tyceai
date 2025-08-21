import { useState } from "react"
import { IconFolder, IconLoader2 } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"

import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Input } from "../ui/input"
import { Label } from "../ui/label"

export default function NewFolderDialog({ createFolder }: { createFolder: (name: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const { mutate, isPending } = useMutation({
    mutationFn: createFolder,
    onSuccess: () => setOpen(false),
    onError: (error) => setError(error),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) {
          setError(null)
        }
        setOpen(open)
      }}>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-12 p-2 [&_svg]:size-6 w-full justify-start">
          <IconFolder />
          New Folder
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader className="space-y-0">
          <DialogTitle>New Folder</DialogTitle>
          <DialogDescription className="sr-only">Create new folder</DialogDescription>
        </DialogHeader>

        <form
          id="create-folder"
          className="px-4 mb-2"
          onSubmit={async (e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const folderName = formData.get("name")?.toString()
            if (folderName) {
              mutate(folderName)
            }
          }}>
          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" className="rounded-lg" name="name" minLength={1} placeholder="Enter folder name" />
            <small className="text-red-600">{error?.message}</small>
          </div>
        </form>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button variant="primary" form="create-folder" disabled={isPending}>
            {isPending && <IconLoader2 className="animate-spin" />}
            Create
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
