import { useState } from "react"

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

export default function DeleteConfirmation({
  documentIds,
  filenames,
  children,
  handleDelete,
  onPopoverClose,
}: {
  documentIds: string[]
  filenames: string[]
  children: React.ReactNode
  handleDelete: (documentIds: string[]) => Promise<void>
  onPopoverClose?: () => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(newOpen) => {
        setOpen(newOpen)
        if (!newOpen && onPopoverClose) {
          onPopoverClose()
        }
      }}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent
        aria-describedby=""
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Delete Confirmation</DialogTitle>
          <DialogDescription className="sr-only">Confirm Delete Operations</DialogDescription>
        </DialogHeader>

        {documentIds.length === 1 ? (
          <div className="gap-2 px-4 break-all">
            Delete <b>{filenames[0]}</b>?
          </div>
        ) : documentIds.length < 15 ? (
          <div className="grid gap-2 px-4">
            Delete following files:
            <ul className="list-disc list-inside">
              {documentIds.map((documentId) => (
                <li key={documentId} className="break-all">
                  {filenames[documentIds.indexOf(documentId)]}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="gap-2 px-4 break-all">
            Delete <b>{documentIds.length} Files</b>?
          </div>
        )}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button data-testid="confirm-delete" variant="primary" onClick={() => handleDelete(documentIds)}>
              Delete
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
