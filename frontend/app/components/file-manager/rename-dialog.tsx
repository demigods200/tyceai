import { useState } from "react"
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
  const [newName, setNewName] = useState(currentName)
  const queryClient = useQueryClient()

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

    if (trimmedName === currentName) {
      setOpen(false)
      return
    }

    renameDocument(trimmedName)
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

      <DialogContent aria-describedby="" onClick={(e) => e.stopPropagation()}>
        <DialogHeader className="space-y-0">
          <DialogTitle>Rename {isFolder ? "Folder" : "File"}</DialogTitle>
          {/* <DialogDescription className="sr-only">Confirm Delete Operations</DialogDescription> */}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="name">New name</Label>
            <Input
              id="name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`Enter ${isFolder ? "folder" : "file"} name`}
              disabled={isPending}
              autoFocus
              onFocus={(e) => {
                // Select filename without extension for files
                if (!isFolder && currentName.includes(".")) {
                  const lastDotIndex = currentName.lastIndexOf(".")
                  e.target.setSelectionRange(0, lastDotIndex)
                } else {
                  e.target.select()
                }
              }}
            />
          </div>

          <div className="flex justify-end gap-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
                Cancel
              </Button>
            </DialogClose>
            <DialogClose asChild>
              <Button type="submit" disabled={isPending || !newName.trim()}>
                {isPending ? <IconLoader2 className="animate-spin mr-2" /> : null}
                Rename
              </Button>
            </DialogClose>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
