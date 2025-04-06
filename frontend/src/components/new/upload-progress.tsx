"use client"

import { useState } from "react"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@radix-ui/react-dialog"
import { IconArrowBarUp, IconCheck, IconCircleX, IconFile, IconLoader2, IconTrash } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { Button } from "../ui/button"
import { DialogFooter, DialogHeader, DialogOverlay } from "../ui/dialog"

export default function UploadProgress({ fileProgress }: { fileProgress: Record<string, number> }) {
  const [open, setOpen] = useState(false)
  const files = Object.entries(fileProgress)
  const pendingFiles = files.filter(([_, progress]) => progress < 100)

  if (!files.length) {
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
            Uploading {pendingFiles.length} files
            <Button className="size-5 [&_svg] ml-4 px-0" variant="ghost">
              <IconCircleX />
            </Button>
          </>
        ) : (
          <>
            <IconCheck />
            Uploaded {files.length} files
          </>
        )}
        <DialogTrigger asChild>
          <Button className={cn("size-5 px-0")} variant="ghost">
            <IconArrowBarUp />
          </Button>
        </DialogTrigger>
      </div>
      <DialogContent
        className={cn(
          "fixed z-50 rounded-xl m-4 w-96 bg-white overflow-clip right-[50%] top-[20%] translate-x-1/2 -translate-y-[20%] animate-[grow_.2s_ease-out]",
        )}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">Uploading {files.length} Files</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 p-4">
          {files.map(([fileName, progress], idx) => {
            const ext = fileName.split(".").at(-1)
            const stem = fileName.split(".").slice(0, -1).join(".")

            return (
              <div className="flex items-center p-3 gap-3 border border-neutral-200 rounded-xl" key={fileName + idx}>
                <Button size="icon" variant="secondary" className="rounded-md [&_svg]:size-5 [&_svg]:text-neutral-500">
                  {progress === 100 ? <IconFile /> : <IconLoader2 className="animate-spin" />}
                </Button>
                <span className="flex-1">{stem}</span>
                <span className="text-sm text-neutral-500">{ext} • 3.5mb</span>
                <Button size="icon" variant="ghost" className="text-neutral-500 size-4">
                  {progress === 100 ? <IconTrash /> : <IconCircleX />}
                </Button>
              </div>
            )
          })}
        </div>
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
