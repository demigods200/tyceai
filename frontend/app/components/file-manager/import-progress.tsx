import { useState } from "react"
import {
  IconCheck,
  IconChevronUp,
  IconCircleCheckFilled,
  IconCircleXFilled,
  IconLoader2,
  IconX,
} from "@tabler/icons-react"
import { useQuery, useQueryClient } from "@tanstack/react-query"

import apiClient from "@/lib/ky"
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

export default function ImportProgress() {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ["import", "progress"],
    queryFn: () => {
      return apiClient.get("google/files/import/progress").json<
        {
          id: number
          file_id: string
          file_name: string
          failed_files: number
          imported_files: number
          total_files: number
        }[]
      >()
    },
    refetchInterval: (query) => {
      const data = query.state.data
      const pendingFiles = data?.filter((file) => file.failed_files + file.imported_files !== file.total_files) ?? []
      return pendingFiles.length > 0 ? 2_000 : false
    },
    placeholderData: [],
  })

  if (!data?.length) {
    return null
  }

  const pendingFiles = data?.filter((file) => file.failed_files + file.imported_files !== file.total_files) ?? []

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
              Importing {pendingFiles.length} file{pendingFiles.length > 1 && "s"}
            </>
          ) : (
            <>
              <IconCheck />
              Imported {data.length} file{data.length > 1 && "s"}
            </>
          )}
        </span>
        <span className="inline-flex gap-2">
          <DialogTrigger asChild>
            <Button className="size-8 [&_svg]:size-6 px-0" variant="ghost" size="icon">
              <IconChevronUp />
            </Button>
          </DialogTrigger>
          <Button
            className="size-8 [&_svg]:size-6 px-0"
            variant="ghost"
            size="icon"
            onClick={async () => {
              queryClient.setQueryData(["import", "progress"], () => [])
              await apiClient.post("google/files/import/progress/clear")
            }}>
            <IconX />
          </Button>
        </span>
      </div>
      <DialogContent className={cn("rounded-xl mx-4 gap-0 w-xl bg-white")}>
        <DialogHeader className="space-y-0">
          <DialogTitle className="flex items-center gap-2">
            {pendingFiles.length > 0 ? `Importing ${pendingFiles.length}/` : "Imported "}
            {data.length} file{data.length > 1 && "s"} from Google Drive
          </DialogTitle>
          <DialogDescription className="sr-only">
            Importing {data.length} File{data.length > 1 && "s"} from Google Drive
          </DialogDescription>
        </DialogHeader>
        <ScrollArea viewportClassName="p-4 max-h-[80vh] [&>div]:flex! [&>div]:flex-col [&>div]:gap-2">
          {data.map((file, idx) => {
            const ext = file.file_name.split(".").at(-1)
            const stem = file.file_name.split(".").slice(0, -1).join(".")

            return (
              <div
                className="flex items-center p-3 gap-3 border border-neutral-200 rounded-xl"
                key={file.file_name + idx}>
                <Button
                  size="icon"
                  variant="secondary"
                  className="rounded-md [&_svg]:size-5 [&_svg]:text-[#9747FF]! bg-[#E7DDFF] hover:bg-[#E7DDFF]">
                  {file.failed_files + file.imported_files === file.total_files ? (
                    <FileTypeIcon name={file.file_name} />
                  ) : (
                    <IconLoader2 className="animate-spin" />
                  )}
                </Button>
                <span className="flex-1 truncate" title={stem}>
                  {stem}
                </span>
                <span className="text-sm text-neutral-500">{ext}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-neutral-500 size-6 [&_svg]:size-5 pointer-events-none">
                  {file.total_files !== file.imported_files + file.failed_files ? (
                    <>
                      <IconLoader2 className="animate-spin group-hover:hidden" />
                      <IconX className="hidden group-hover:block" />
                    </>
                  ) : file.failed_files > 0 ? (
                    <IconCircleXFilled className="text-red-500" />
                  ) : (
                    <IconCircleCheckFilled className="text-green-500" />
                  )}
                </Button>
              </div>
            )
          })}
        </ScrollArea>
        <DialogFooter>
          <DialogClose asChild>
            <Button
              onClick={async () => {
                queryClient.setQueryData(["import", "progress"], () => [])
                await apiClient.post("google/files/import/progress/clear")
              }}
              variant="secondary">
              Clear
            </Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="primary">Minimize</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
