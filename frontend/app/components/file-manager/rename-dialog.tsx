import { useEffect, useState } from "react"
import { IconLoader2 } from "@tabler/icons-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import apiClient from "@/lib/ky"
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

interface RenameDialogProps {
  documentId: string
  currentName: string
  currentPath: string[]
  isFolder: boolean
  children: React.ReactNode
  onPopoverClose: () => void
}

export default function RenameDialog({
  documentId,
  currentName,
  currentPath,
  isFolder,
  children,
  onPopoverClose,
}: RenameDialogProps) {
  const [open, setOpen] = useState(false)

  // Extract name and extension for files
  const getNameAndExtension = (filename: string) => {
    if (isFolder || !filename.includes(".")) {
      return { name: filename, extension: "" }
    }
    const lastDotIndex = filename.lastIndexOf(".")
    return {
      name: filename.substring(0, lastDotIndex),
      extension: filename.substring(lastDotIndex),
    }
  }

  const { name: currentNameWithoutExt, extension } = getNameAndExtension(currentName)
  const [newName, setNewName] = useState(currentNameWithoutExt)
  const queryClient = useQueryClient()

  // Reset the input when dialog opens
  useEffect(() => {
    if (open) {
      setNewName(currentNameWithoutExt)
    }
  }, [open, currentNameWithoutExt])

  const { mutate: renameDocument, isPending } = useMutation({
    mutationFn: async (name: string) => {
      const newDocumentPath = [...currentPath, name].join("/")
      const oldDocumentPath = [...currentPath, currentName].join("/")

      if (newDocumentPath === oldDocumentPath) {
        return
      }

      console.log("renaming document ", documentId, " to ", newDocumentPath, "from ", oldDocumentPath)

      await apiClient.post("kb-document/rename", {
        json: {
          document_id: documentId,
          new_virtual_path: newDocumentPath,
        },
      })
    },
    onSuccess: async () => {
      setOpen(false)
      toast.success(`${isFolder ? "Folder" : "File"} renamed successfully`)
      // Invalidate queries to refresh the file list
      await queryClient.invalidateQueries({ queryKey: ["files", currentPath] })
    },
    onError: (error) => {
      console.error("Error renaming:", error)
      toast.error(`Failed to rename ${isFolder ? "folder" : "file"}`)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = newName.trim()

    if (!trimmedName) {
      toast.error("Name cannot be empty")
      return
    }

    if (trimmedName === currentNameWithoutExt) {
      setOpen(false)
      return
    }

    // For files, combine the new name with the original extension
    const finalName = isFolder || !extension ? trimmedName : trimmedName + extension
    renameDocument(finalName)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        setOpen(newOpen)
        if (!newOpen) {
          onPopoverClose()
        }
      }}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent
        aria-describedby=""
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Rename {isFolder ? "Folder" : "File"}</DialogTitle>
          <DialogDescription className="sr-only">Rename {isFolder ? "folder" : "file"} dialog</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="px-4">
          <div className="grid gap-4 mb-6">
            <Label htmlFor="name">
              {isFolder ? "New folder name" : `New name${extension ? ` (${extension} extension will be kept)` : ""}`}
            </Label>
            <Input
              id="name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`Enter ${isFolder ? "folder" : "file"} name`}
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
            <DialogClose asChild>
              <Button type="submit" variant="primary" disabled={isPending || !newName.trim()}>
                {isPending ? <IconLoader2 className="animate-spin mr-2" /> : null}
                Rename
              </Button>
            </DialogClose>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
