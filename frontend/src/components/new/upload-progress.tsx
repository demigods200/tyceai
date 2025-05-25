import { useState } from "react"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@radix-ui/react-dialog"
import { IconCheck, IconChevronUp, IconCircleX, IconLoader2, IconTrash, IconX } from "@tabler/icons-react"

import { formatFileSize } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../file-manager/FileTypeIcon"
import { Button } from "../ui/button"
import { DialogDescription, DialogFooter, DialogHeader, DialogOverlay } from "../ui/dialog"
import { ScrollArea } from "../ui/scroll-area"

export default function UploadProgress({
  fileProgress,
  resetUploadProgress,
  handleDelete,
}: {
  fileProgress: UploadProgress[]
  resetUploadProgress: () => void
  handleDelete: (path: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const pendingFiles = fileProgress.filter((file) => file.progress === 0)

  if (!fileProgress.length) {
    return null
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogOverlay />
      <div
        className={cn(
          "flex items-center gap-2 bg-primary text-white p-4 m-4 rounded-xl fixed top-[90%] right-0 animate-[grow_.2s_ease-in] direction-reverse",
          open && "animate-out slide-out-to-top-12 hidden",
        )}>
        {pendingFiles.length > 0 ? (
          <>
            <IconLoader2 className={cn("animate-spin")} />
            Uploading {fileProgress.length} file{fileProgress.length > 1 && "s"}
          </>
        ) : (
          <>
            <IconCheck />
            Uploaded {fileProgress.length} file{fileProgress.length > 1 && "s"}
          </>
        )}
        <DialogTrigger asChild>
          <Button className="size-8 [&_svg]:size-6 px-0 ml-6" variant="ghost" size="icon">
            <IconChevronUp />
          </Button>
        </DialogTrigger>
        <Button
          className="size-8 [&_svg]:size-6 px-0"
          variant="ghost"
          size="icon"
          onClick={() => {
            for (const file of fileProgress) {
              file.abortController?.abort("canceled")
            }
            resetUploadProgress()
          }}>
          <IconX />
        </Button>
      </div>
      <DialogContent
        className={cn(
          "fixed z-50 rounded-xl m-4 w-xl bg-white overflow-clip right-[50%] top-[20%] translate-x-1/2 -translate-y-[20%] animate-[grow_.2s_ease-out]",
        )}>
        <DialogHeader className="space-y-0">
          <DialogTitle className="flex items-center gap-2">
            Uploading {fileProgress.length} File{fileProgress.length > 1 && "s"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Uploading {fileProgress.length} File{fileProgress.length > 1 && "s"}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea viewportClassName="p-4 max-h-[80vh] [&>div]:flex! [&>div]:flex-col [&>div]:gap-2">
          {fileProgress.map((file, idx) => {
            const ext = file.name.split(".").at(-1)
            const stem = file.name.split(".").slice(0, -1).join(".")

            return (
              <div className="flex items-center p-3 gap-3 border border-neutral-200 rounded-xl" key={file.name + idx}>
                <Button
                  size="icon"
                  variant="secondary"
                  className="rounded-md [&_svg]:size-5 [&_svg]:text-[#9747FF]! bg-[#E7DDFF] hover:bg-[#E7DDFF]">
                  {file.progress === 100 ? <FileTypeIcon name={file.name} /> : <IconLoader2 className="animate-spin" />}
                </Button>
                <span className="flex-1 truncate" title={stem}>
                  {stem}
                </span>
                <span className="text-sm text-neutral-500">
                  {ext} • {formatFileSize(file.size).replace(" ", "").toLowerCase()}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-neutral-500 size-4"
                  onClick={() => {
                    if (file.progress === 100) {
                      handleDelete([file.path])
                    } else {
                      file.abortController?.abort("canceled")
                    }
                  }}>
                  {file.progress === 100 ? <IconTrash className="text-red" /> : <IconCircleX />}
                </Button>
              </div>
            )
          })}
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary">Minimize</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
