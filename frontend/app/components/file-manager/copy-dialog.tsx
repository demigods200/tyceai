import { useEffect, useState } from "react"
import { useFileOperations } from "@/hooks/use-file-operations"
import type { DocumentMetadata } from "@/types/s3"
import type { DialogProps } from "@radix-ui/react-dialog"
import { IconLoader2 } from "@tabler/icons-react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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

interface CopyDialogProps {
  documentId?: string
  currentName: string
  currentPath: string[]
  children: React.ReactNode
  onPopoverClose: (newDocumentId?: string) => void
}

export default function CopyDialog({
  documentId,
  currentName,
  currentPath,
  children,
  onPopoverClose,
  ...props
}: CopyDialogProps & DialogProps) {
  const [open, setOpen] = useState(false)

  // Extract name and extension for files
  const getNameAndExtension = (filename: string) => {
    if (!filename.includes(".")) {
      return { name: filename, extension: "" }
    }
    const lastDotIndex = filename.lastIndexOf(".")
    return {
      name: filename.substring(0, lastDotIndex),
      extension: filename.substring(lastDotIndex),
    }
  }

  const { name: currentNameWithoutExt, extension } = getNameAndExtension(currentName)
  const [newName, setNewName] = useState(`Copy of ${currentNameWithoutExt}`)
  const { handleMakeCopy } = useFileOperations(currentPath)

  // Reset the input when dialog opens
  useEffect(() => {
    if (props.open) {
      setNewName(`Copy of ${currentNameWithoutExt}`)
      setOpen(true)
    }
  }, [props.open, currentNameWithoutExt])

  const { mutate: copyDocument, isPending } = useMutation({
    mutationFn: async (name: string) => {
      if (documentId) {
        const response = (await handleMakeCopy(documentId, name)) as DocumentMetadata
        return response
      }
    },
    onSuccess: async (data?: DocumentMetadata) => {
      const newId = data?.id as string | undefined
      setOpen(false)
      onPopoverClose(newId)
    },
    onError: (error) => {
      console.error("Error copying:", error)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = newName.trim()

    if (!trimmedName) {
      toast.error("Name cannot be empty")
      return
    }
    if (trimmedName.includes("/")) {
      toast.error('Name cannot contain "/"')
      return
    }

    // For files, combine the new name with the original extension
    const finalName = extension ? trimmedName + extension : trimmedName
    copyDocument(finalName)
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (!newOpen) {
      onPopoverClose()
    }
    props.onOpenChange?.(newOpen)
  }

  return (
    <Dialog {...props} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent
        aria-describedby=""
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Make a Copy</DialogTitle>
          <DialogDescription className="sr-only">Copy file dialog</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="px-4">
          <div className="grid gap-4 mb-6">
            <Label htmlFor="name">New file name</Label>
            <Input
              id="name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Enter file name"
              disabled={isPending}
              autoFocus
              onFocus={(e) => e.target.select()}
            />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={isPending}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" variant="primary" disabled={isPending || !newName.trim()}>
              {isPending ? <IconLoader2 className="animate-spin mr-2" /> : null}
              Copy
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
