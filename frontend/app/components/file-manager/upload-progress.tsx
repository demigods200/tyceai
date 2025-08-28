import { useState } from "react"
import { type UploadProgress } from "@/types/s3"
import {
  IconCheck,
  IconChevronUp,
  IconCircleCheckFilled,
  IconCircleXFilled,
  IconFolder,
  IconLoader2,
  IconX,
} from "@tabler/icons-react"

import { formatFileSize } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { ScrollArea } from "../ui/scroll-area"

function FolderStatus({ folderName, files = [] }: { folderName: string; files: UploadProgress[] }) {
  const uploaded = files.filter((file) => file.progress === 100)
  const failed = files.filter((file) => file.error)
  const isLoading = uploaded.length + failed.length !== files.length
  const isFailed = failed.length > 0

  return (
    <div className="flex items-center p-3 gap-3 border border-neutral-200 rounded-xl" onClick={() => {}}>
      <div className="size-12 flex items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:text-primary bg-[#EAF2FF]">
        <IconFolder />
      </div>
      <span className="flex-1 truncate">{folderName.split("/").at(0)}</span>
      <span className="text-sm text-neutral-500">
        {uploaded.length} of {files.length}
      </span>
      <Button
        size="icon"
        variant="ghost"
        className="text-neutral-500 size-6 [&_svg]:size-5"
        onClick={() => {
          if (isLoading) {
            for (const file of files) {
              file.abortController?.abort("canceled")
            }
          }
        }}>
        {isLoading ? (
          <>
            <IconLoader2 className="animate-spin group-hover:hidden" />
            <IconX className="hidden group-hover:block" />
          </>
        ) : isFailed ? (
          <IconCircleXFilled className="text-red-500" />
        ) : (
          <IconCircleCheckFilled className="text-green-500" />
        )}
      </Button>
    </div>
  )
}

function FileStatus({ file }: { file: UploadProgress }) {
  const ext = file.name.split(".").at(-1)
  const stem = file.name.split(".").slice(0, -1).join(".")
  const title = (file.path || file.name).split("/").slice(1).join("/")
  const isLoading = file.progress !== 100
  const isFailed = Boolean(file.error)

  return (
    <div className="flex items-center p-3 gap-3 border border-neutral-200 rounded-xl">
      <div className="size-12 flex items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:text-[#9747FF] bg-[#E7DDFF]">
        <FileTypeIcon name={file.name} />
      </div>
      <span className="flex-1 truncate" title={title}>
        {stem}
      </span>
      <span className="text-sm text-neutral-500">
        {ext} • {formatFileSize(file.size).replace(" ", "").toLowerCase()}
      </span>
      <Button
        size="icon"
        variant="ghost"
        className="group text-neutral-500 size-6 [&_svg]:size-5"
        onClick={() => {
          if (isLoading) {
            file.abortController?.abort("canceled")
          }
        }}>
        {isLoading ? (
          <>
            <IconLoader2 className="animate-spin group-hover:hidden" />
            <IconX className="hidden group-hover:block" />
          </>
        ) : isFailed ? (
          <IconCircleXFilled className="text-red-500" />
        ) : (
          <IconCircleCheckFilled className="text-green-500" />
        )}
      </Button>
    </div>
  )
}

export default function UploadProgress({
  fileProgress,
  resetUploadProgress,
}: {
  fileProgress: UploadProgress[]
  resetUploadProgress: () => void
}) {
  const [open, setOpen] = useState(false)
  const pendingFiles = fileProgress.filter((file) => file.progress === 0 && !file.error)

  const grouped = Object.groupBy?.(fileProgress, (obj) => obj.relativePath?.split("/").at(0) ?? "")
  const pendingGrouped = Object.groupBy?.(pendingFiles, (obj) => obj.relativePath?.split("/").at(0) ?? "")

  if (!fileProgress.length) {
    return null
  }

  const completedItemCount = (grouped[""]?.length ?? 0) + Object.keys(grouped).filter(Boolean).length
  const pendingItemCount = (pendingGrouped[""]?.length ?? 0) + Object.keys(pendingGrouped).filter(Boolean).length

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogOverlay />
      <div
        className={cn(
          "flex items-center justify-between bg-primary text-white p-4 rounded-xl animate-in slide-in-from-bottom-12",
          open && "hidden",
        )}>
        <span className="inline-flex gap-2">
          {pendingItemCount > 0 ? (
            <>
              <IconLoader2 className={cn("animate-spin")} />
              Uploading {pendingItemCount} item{pendingItemCount > 1 && "s"}
            </>
          ) : (
            <>
              <IconCheck />
              Uploaded {completedItemCount} item{completedItemCount > 1 && "s"}
            </>
          )}
        </span>
        <span className="inline-flex gap-2">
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
        </span>
      </div>
      <DialogContent className={cn("rounded-xl mx-4 gap-0 w-xl bg-white")}>
        <DialogHeader className="space-y-0">
          <DialogTitle className="flex items-center gap-2">
            {pendingItemCount > 0 ? (
              <>
                Uploading {pendingItemCount} item{pendingItemCount > 1 && "s"}
              </>
            ) : (
              <>
                Uploaded {completedItemCount} item{completedItemCount > 1 && "s"}
              </>
            )}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Uploading {fileProgress.length} File{fileProgress.length > 1 && "s"}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea viewportClassName="p-4 max-h-[80vh] [&>div]:flex! [&>div]:flex-col [&>div]:gap-2">
          {Object.entries(grouped).map(([path, files], idx) =>
            path ? (
              <FolderStatus folderName={path} files={files ?? []} key={path + idx} />
            ) : (
              files?.map((file, jdx) => {
                return <FileStatus file={file} key={file.name + jdx} />
              })
            ),
          )}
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
