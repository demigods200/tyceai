import { useState } from "react"
import { IconLoader2 } from "@tabler/icons-react"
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

export default function Rename({
  path,
  children,
  handleRename,
}: {
  path: string
  children: React.ReactNode
  handleRename: (path: string, newName: string) => Promise<void>
}) {
  // Extract name from path, handling both trailing slashes and regular paths
  const extractName = (path: string) => {
    // Remove trailing slash if it exists
    const cleanPath = path.endsWith("/") ? path.slice(0, -1) : path
    return cleanPath.split("/").pop() ?? ""
  }

  const fileName = extractName(path)
  const [newName, setNewName] = useState(fileName)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [open, setOpen] = useState(false)

  const handleSubmit = async () => {
    if (!newName.trim() || newName === fileName) {
      return
    }

    setIsSubmitting(true)
    try {
      await handleRename(path, newName.trim())
      setOpen(false) // Close dialog on success
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleSubmit()
    }
  }

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen)
    if (newOpen) {
      // Reset form when opening
      setNewName(fileName)
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent
        aria-describedby=""
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        <DialogHeader className="space-y-0">
          <DialogTitle>Rename</DialogTitle>
          <DialogDescription className="sr-only">Rename Operation</DialogDescription>
        </DialogHeader>

        <div className="px-4 py-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Enter new name"
            autoFocus
            className="col-1 row-1 h-10 px-2 text-lg text-ellipsis font-normal leading-snug focus-visible:ring-0 focus-visible:ring-opacity-0 focus-visible:ring-transparent bg-inherit focus:border-1 focus:border-neutral-300 hover:border-1 hover:border-neutral-300"
            disabled={isSubmitting}
          />
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary" disabled={isSubmitting}>
              Cancel
            </Button>
          </DialogClose>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={isSubmitting || !newName.trim() || newName === fileName}
          >
            {isSubmitting ? (
              <>
                <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
                Renaming...
              </>
            ) : (
              "Rename"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
