import { useState } from "react"
import type { ImportFile, ImportProgress } from "@/types/s3"
import { IconCheck, IconChevronUp, IconExclamationCircle, IconFolder, IconLoader2, IconX } from "@tabler/icons-react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import { TyceFile } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"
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

function InlineFileStatus({ file, error }: { file: ImportFile; error?: string }) {
  return (
    <div className="flex justify-between px-3 py-1 text-sm">
      <span className="truncate max-w-[90%]">
        {file.file_name}
        {file.file_name.toLowerCase().endsWith(".docx") && " (docx -> tc)"}
      </span>
      {error ? (
        <Tooltip>
          <TooltipTrigger>
            <IconX className="text-red-800 min-w-6" />
          </TooltipTrigger>
          <TooltipContent>{error}</TooltipContent>
        </Tooltip>
      ) : (
        <IconCheck className="text-green-800" />
      )}
    </div>
  )
}

function CancelImportDialog({
  className,
  children,
  pendingFiles,
}: {
  className?: string
  children: React.ReactNode
  pendingFiles: ImportFile[]
}) {
  const queryClient = useQueryClient()

  return (
    <Dialog>
      <DialogTrigger
        asChild
        className={className}
        onClick={async () => {
          if (pendingFiles.length === 0) {
            queryClient.setQueryData(["import", "progress"], () => [])
            await apiClient.post("google/files/import/progress/clear")
          }
        }}>
        {children}
      </DialogTrigger>
      {pendingFiles.length > 0 && (
        <DialogContent aria-describedby={undefined}>
          <DialogHeader className="space-y-0">
            <DialogTitle className="flex items-center gap-2">Cancel all imports</DialogTitle>
          </DialogHeader>
          <div className="mx-4">Would you like to cancel all ongoing imports?</div>
          <DialogFooter className="sm:justify-end">
            <DialogClose asChild>
              <Button variant="primary">Continue Imports</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button
                onClick={async () => {
                  queryClient.setQueryData(["import", "progress"], () => [])
                  await apiClient.post("google/files/import/progress/clear")
                }}
                variant="secondary">
                Cancel Imports
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  )
}

function FileStatus({ file }: { file: ImportProgress }) {
  const ext = file.file_name.split(".").at(-1)
  const extFinal = ext === "docx" ? `docx -> ${TyceFile.Document}` : ext
  const failedFiles = Object.entries(file.failed_files)
  const isLoading = failedFiles.length + file.imported_files.length !== file.total_files.length
  const isFailed = failedFiles.length === file.total_files.length
  const partialFail = failedFiles.length > 0
  const isFolder = file.mime_type === "application/vnd.google-apps.folder"
  const allFiles = Object.fromEntries(file.total_files.map((f) => [f.file_id, f]))

  return (
    <Collapsible className="border border-neutral-200 rounded-xl">
      <CollapsibleTrigger className="w-full flex items-center p-3 gap-3 cursor-pointer">
        <div
          className={cn(
            "size-12 flex items-center justify-center rounded-md [&_svg]:size-5",
            isFolder ? "[&_svg]:text-primary bg-[#EAF2FF]" : "[&_svg]:text-[#9747FF] bg-[#E7DDFF]",
          )}>
          {isFolder ? <IconFolder /> : <FileTypeIcon name={file.file_name} />}
        </div>
        <span className="flex-1 truncate text-left" title={file.file_name}>
          {file.file_name}
        </span>
        <span className="text-sm text-neutral-500">
          {isFolder
            ? file.total_files.length > 1
              ? isLoading || failedFiles.length === 0
                ? `${file.imported_files.length} / ${file.total_files.length}`
                : `${failedFiles.length} file${failedFiles.length > 1 ? "s" : ""} failed`
              : null
            : extFinal}
        </span>
        <div className="flex items-center justify-center text-neutral-500 size-6 [&_svg]:size-5">
          {isLoading ? (
            <IconLoader2 className="animate-spin" />
          ) : isFailed ? (
            <IconX className="text-red-800" />
          ) : partialFail ? (
            <IconExclamationCircle className="text-yellow-500" />
          ) : (
            <IconCheck className="text-green-800" />
          )}
        </div>
      </CollapsibleTrigger>
      {file.total_files.length > 1 && (
        <CollapsibleContent>
          {failedFiles.map(([file_id, error]) => (
            <InlineFileStatus file={allFiles[file_id]} error={error} key={file_id} />
          ))}
          {file.imported_files.map((file_id) => (
            <InlineFileStatus file={allFiles[file_id]} key={file_id} />
          ))}
        </CollapsibleContent>
      )}
    </Collapsible>
  )
}
export default function ImportProgress() {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ["import", "progress"],
    queryFn: () => apiClient.get("google/files/import/progress").json<ImportProgress[]>(),
    refetchInterval: (query) => {
      const data = query.state.data
      const pendingFiles =
        data?.filter(
          (file) => Object.keys(file.failed_files).length + file.imported_files.length !== file.total_files.length,
        ) ?? []
      return pendingFiles.length > 0 ? 2_000 : false
    },
    placeholderData: [],
  })

  if (!data?.length) {
    return null
  }

  const pendingFiles =
    data?.filter(
      (file) => Object.keys(file.failed_files).length + file.imported_files.length !== file.total_files.length,
    ) ?? []

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogOverlay />
      <div
        className={cn(
          "flex items-center justify-between bg-primary text-white p-4 rounded-xl animate-in slide-in-from-top-12",
          open && "hidden",
        )}>
        <span className="inline-flex gap-2">
          {pendingFiles.length > 0 ? (
            <>
              <IconLoader2 className={cn("animate-spin")} />
              Importing {pendingFiles.length} item{pendingFiles.length > 1 && "s"}
            </>
          ) : (
            <>
              <IconCheck />
              Imported {data.length} item{data.length > 1 && "s"}
            </>
          )}
        </span>
        <span className="inline-flex gap-2">
          <DialogTrigger asChild>
            <Button className="size-8 [&_svg]:size-6 px-0 ml-6" variant="ghost" size="icon">
              <IconChevronUp />
            </Button>
          </DialogTrigger>
          <CancelImportDialog className="size-8 [&_svg]:size-6 px-0" pendingFiles={pendingFiles}>
            <Button variant="ghost" size="icon">
              <IconX />
            </Button>
          </CancelImportDialog>
        </span>
      </div>
      <DialogContent className={cn("rounded-xl mx-4 gap-0 max-w-2xl bg-white")}>
        <DialogHeader className="space-y-0">
          <DialogTitle className="flex items-center gap-2">
            {pendingFiles.length > 0 ? `Importing ${pendingFiles.length} ` : "Imported "}
            item{data.length > 1 && "s"} from Google Drive
          </DialogTitle>
          <DialogDescription className="sr-only">
            Importing {data.length} item{data.length > 1 && "s"} from Google Drive
          </DialogDescription>
        </DialogHeader>
        <ScrollArea viewportClassName="p-4 max-h-[80vh] [&>div]:flex! [&>div]:flex-col [&>div]:gap-2">
          {data.map((file) => (
            <FileStatus file={file} key={file.file_id} />
          ))}
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <CancelImportDialog pendingFiles={pendingFiles}>
              <Button variant="secondary">Cancel</Button>
            </CancelImportDialog>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary">Minimize</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
