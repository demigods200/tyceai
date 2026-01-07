import { useState } from "react"
import { useUploadStore } from "@/stores/upload-store"
import { type UploadProgress } from "@/types/s3"
import { IconCheck, IconChevronUp, IconExclamationCircle, IconFolder, IconLoader2, IconX } from "@tabler/icons-react"

import { formatFileSize, TyceFile } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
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
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

function InlineFileStatus({ file, error }: { file: UploadProgress; error?: string }) {
  return (
    <div className="flex justify-between px-3 py-1.5 text-sm">
      <span className="truncate max-w-[90%]">
        {file.name}
        {file.name.toLowerCase().endsWith(".docx") && " (docx -> tc)"}
      </span>
      {error ? (
        <Tooltip>
          <TooltipTrigger>
            <IconX className="text-red-800 size-5" />
          </TooltipTrigger>
          <TooltipContent>{error}</TooltipContent>
        </Tooltip>
      ) : file.progress === 100 ? (
        <IconCheck className="text-green-800 size-5" />
      ) : (
        <IconLoader2 className="text-neutral-500 size-5 animate-spin" />
      )}
    </div>
  )
}

function CancelUploadDialog({
  className,
  children,
  uploadingFiles,
  resetUploadProgress,
}: {
  className?: string
  children: React.ReactNode
  uploadingFiles: UploadProgress[]
  resetUploadProgress: () => void
}) {
  const handleCancel = () => {
    // TODO: also handle if stale files are present in s3 since create-from-s3 requests
    // is succesful and then the user cancels.
    for (const file of uploadingFiles) {
      file.abortController?.abort("canceled")
    }
    resetUploadProgress()
  }
  return (
    <Dialog>
      <DialogTrigger
        asChild
        className={className}
        onClick={async () => {
          if (uploadingFiles.length === 0) {
            resetUploadProgress()
          }
        }}>
        {children}
      </DialogTrigger>
      {uploadingFiles.length > 0 && (
        <DialogContent aria-describedby={undefined}>
          <DialogHeader className="space-y-0">
            <DialogTitle className="flex items-center gap-2">Cancel all uploads</DialogTitle>
          </DialogHeader>
          <div className="mx-4">Would you like to cancel all ongoing uploads?</div>
          <DialogFooter className="sm:justify-end">
            <DialogClose asChild>
              <Button variant="primary">Continue Uploads</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button onClick={handleCancel} variant="secondary">
                Cancel Uploads
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}

function FolderStatus({
  folderName,
  files = [],
  onRemoveFile,
}: {
  folderName: string
  files: UploadProgress[]
  onRemoveFile: (fileId: string) => void
}) {
  const uploaded = files.filter((file) => file.progress === 100)
  const failed = files.filter((file) => file.error)
  const isLoading = uploaded.length + failed.length !== files.length
  const partialFail = failed.length > 0
  const isFailed = failed.length === files.length

  return (
    <Collapsible className="border border-neutral-200 rounded-xl">
      <CollapsibleTrigger className="w-full flex items-center p-3 gap-3 cursor-pointer">
        <div className="size-12 flex items-center justify-center rounded-md [&_svg]:size-5 [&_svg]:text-primary bg-[#EAF2FF]">
          <IconFolder />
        </div>
        <span className="flex-1 truncate text-left">{folderName.split("/").at(0)}</span>
        <span className="text-sm text-neutral-500">
          {isLoading || failed.length === 0
            ? `${uploaded.length} / ${files.length}`
            : `${failed.length} file${failed.length > 1 ? "s" : ""} failed`}
        </span>
        <div
          role="button"
          tabIndex={0}
          className="inline-flex items-center justify-center rounded-md hover:bg-neutral-100 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-50 size-6 [&_svg]:size-5"
          onClick={() => {
            if (isLoading) {
              for (const file of files) {
                file.abortController?.abort("canceled")
                onRemoveFile(file.id)
              }
            }
          }}>
          {isLoading ? (
            <>
              <IconLoader2 className="animate-spin group-hover:hidden text-neutral-500" />
              <IconX className="hidden group-hover:block" />
            </>
          ) : isFailed ? (
            <IconX className="text-red-500" />
          ) : partialFail ? (
            <IconExclamationCircle className="text-yellow-500" />
          ) : (
            <IconCheck className="text-green-800" />
          )}
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        {files.map((file, idx) => (
          <InlineFileStatus file={file} error={file.error?.message} key={file.path + idx} />
        ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

function FileStatus({ file, onRemoveFile }: { file: UploadProgress; onRemoveFile: (fileId: string) => void }) {
  const ext = file.name.split(".").at(-1)
  const extFinal = ext === "docx" ? `docx -> ${TyceFile.Document}` : ext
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
        {extFinal} • {formatFileSize(file.size)}
      </span>
      <Button
        size="icon"
        variant="ghost"
        className="group text-neutral-500 size-6 [&_svg]:size-5"
        onClick={() => {
          if (isLoading) {
            file.abortController?.abort("canceled")
            onRemoveFile(file.id)
          }
        }}>
        {isLoading ? (
          <>
            <IconLoader2 className="animate-spin group-hover:hidden" />
            <IconX className="hidden group-hover:block" />
          </>
        ) : isFailed ? (
          <IconX className="text-red-500" />
        ) : (
          <IconCheck className="text-green-800" />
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
  const { setUploadProgress } = useUploadStore()
  const uploadingFiles = fileProgress.filter((file) => file.progress < 100 && !file.error)

  const removeFile = (fileId: string) => {
    setUploadProgress((prev) => prev.filter((f) => f.id !== fileId))
  }

  const grouped = Object.groupBy?.(fileProgress, (obj) => obj.relativePath?.split("/").at(0) ?? "")
  const uploadingGrouped = Object.groupBy?.(uploadingFiles, (obj) => obj.relativePath?.split("/").at(0) ?? "")

  if (!fileProgress.length) {
    return null
  }

  const completedItemCount = (grouped[""]?.length ?? 0) + Object.keys(grouped).filter(Boolean).length
  const uploadingItemCount = (uploadingGrouped[""]?.length ?? 0) + Object.keys(uploadingGrouped).filter(Boolean).length

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogOverlay />
      <div
        className={cn(
          "flex items-center justify-between bg-primary text-white p-4 rounded-xl animate-in slide-in-from-bottom-12",
          open && "hidden",
        )}>
        <span className="inline-flex gap-2">
          {uploadingItemCount > 0 ? (
            <>
              <IconLoader2 className={cn("animate-spin")} />
              Uploading {uploadingItemCount} item{uploadingItemCount > 1 && "s"}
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
            <Button
              data-testid="expand-upload-progress"
              className="size-8 [&_svg]:size-6 px-0 ml-6"
              variant="ghost"
              size="icon">
              <IconChevronUp />
            </Button>
          </DialogTrigger>
          <CancelUploadDialog uploadingFiles={uploadingFiles} resetUploadProgress={resetUploadProgress}>
            <Button
              data-testid="cancel-upload-progress"
              className="size-8 [&_svg]:size-6 px-0"
              variant="ghost"
              size="icon">
              <IconX />
            </Button>
          </CancelUploadDialog>
        </span>
      </div>
      <DialogContent className={cn("rounded-xl mx-4 gap-0 max-w-2xl bg-white")}>
        <DialogHeader className="space-y-0">
          <DialogTitle className="flex items-center gap-2">
            {uploadingItemCount > 0 ? (
              <>
                Uploading {uploadingItemCount} item{uploadingItemCount > 1 && "s"}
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
              <FolderStatus folderName={path} files={files ?? []} onRemoveFile={removeFile} key={path + idx} />
            ) : (
              files?.map((file, jdx) => {
                return <FileStatus file={file} onRemoveFile={removeFile} key={file.name + jdx} />
              })
            ),
          )}
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <CancelUploadDialog uploadingFiles={uploadingFiles} resetUploadProgress={resetUploadProgress}>
              <Button variant="secondary">Cancel</Button>
            </CancelUploadDialog>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary">Minimize</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
