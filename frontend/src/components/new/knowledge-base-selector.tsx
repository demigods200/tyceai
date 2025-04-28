import { Fragment, useState } from "react"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileManager } from "@/hooks/use-file-manager"
import { DialogProps } from "@radix-ui/react-dialog"
import {
  IconArrowDown,
  IconArrowUp,
  IconChevronsRight,
  IconCircleCheckFilled,
  IconDots,
  IconDownload,
  IconFolder,
  IconLoader2,
  IconRefresh,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react"

import dayjs from "@/lib/dayjs"
import apiClient from "@/lib/ky"
import { cn } from "@/lib/utils"
import DeleteConfirmation from "../file-manager/delete-confirmation"
import FileTypeIcon from "../file-manager/FileTypeIcon"
import { Button } from "../ui/button"
import { Checkbox } from "../ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type Props = {
  multiple?: boolean
  onPick: (files: File[]) => void
} & DialogProps

export default function KnowledgeBaseSelector({ multiple, onPick, ...props }: Props) {
  const [selectedFiles, setSelectedFiles] = useState<string[]>([])
  const [currentPath, setCurrentPath] = useState(["documents"])
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const { files, handleDelete, isLoading } = useFileManager({ path: currentPath, sort })
  const { download, isDownloading } = useDownloadFile()

  const onOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedFiles([])
      setCurrentPath(["documents"])
    }
    props.onOpenChange(open)
  }

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="min-w-5/6 lg:min-w-3/5 max-h-[90vh] flex flex-col gap-0 p-0">
        <div className="px-6">
          <DialogHeader>
            <Breadcrumbs path={currentPath} setPath={setCurrentPath} />
          </DialogHeader>
          <div className="py-2">
            <div className="relative">
              <IconSearch className="absolute top-1/2 -translate-y-1/2 left-2 text-[#BDBDBD]" />
              <Input type="search" placeholder="Search a folder or file" className="rounded-full pl-10" />
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-6 bg-[#F6F7F8]">
          <div className="flex flex-col gap-3 bg-white py-4 px-6 rounded-2xl">
            <div className={cn("grid gap-6 items-center p-2 border-b border-neutral-200 grid-cols-[1.5fr_1fr_auto]")}>
              <Button
                className="text-[#4f4f4f] font-medium flex items-center gap-2 max-w-min p-0"
                variant="link"
                onClick={() => {
                  setSort((old) => ({ name: old.name === "desc" ? "asc" : "desc" }))
                }}>
                Name
                {sort.name && (sort.name === "asc" ? <IconArrowUp /> : <IconArrowDown />)}
              </Button>
              <Button
                className="text-[#4f4f4f] font-medium flex items-center gap-2 max-w-min p-0"
                variant="link"
                onClick={() => {
                  setSort((old) => ({ updateDate: old.updateDate === "desc" ? "asc" : "desc" }))
                }}>
                Last Update
                {sort.updateDate && (sort.updateDate === "asc" ? <IconArrowUp /> : <IconArrowDown />)}
              </Button>
              <div className="w-10"></div>
            </div>

            <div>
              {isLoading &&
                new Array(5).fill(null).map((_, idx) => (
                  <div
                    key={idx}
                    className={cn("grid gap-6 items-center py-3 px-2 select-none grid-cols-[1.5fr_1fr_auto]")}>
                    <div className="place-items-center flex align-center gap-6">
                      <Skeleton className="size-10 rounded-md bg-neutral-300 select-none" />
                      <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                    </div>
                    <div className="text-[#828282]">
                      <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
                    </div>
                    <div>
                      <Button variant="ghost" size="icon" className="text-[#828282]">
                        <IconDots className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                ))}

              {/* Table Rows */}
              {!isLoading &&
                files.map((file, i) => (
                  <div
                    key={file.path + file.name}
                    className={cn(
                      "grid grid-cols-[1.5fr_1fr_50px] gap-6 items-center py-3 px-2 rounded-lg select-none",
                      selectedFiles.includes(file.path) ? "bg-primary/10" : "hover:bg-[#f2f2f2]",
                    )}
                    onDoubleClick={(e) => {
                      e.preventDefault()
                      if (file.isFolder) {
                        setSelectedFiles([])
                        setCurrentPath(currentPath.concat([file.name]))
                      } else {
                        // onFileSelect?.(file)
                      }
                    }}
                    onClick={(e) => {
                      e.preventDefault()
                      if (file.isFolder) {
                        return
                      }
                      if (!e.shiftKey && !e.metaKey) {
                        if (selectedFiles.includes(file.path)) {
                          setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.path))
                        } else {
                          setSelectedFiles([file.path])
                        }
                      }
                      if (e.metaKey) {
                        if (selectedFiles.includes(file.path)) {
                          setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.path))
                        } else {
                          setSelectedFiles((oldFiles) => oldFiles.concat([file.path]))
                        }
                      }
                      if (e.shiftKey) {
                        const lastSelectedFile = selectedFiles.at(-1)
                        if (lastSelectedFile) {
                          setSelectedFiles((oldFiles) => {
                            const index = files.findIndex((file) => file.path === lastSelectedFile)
                            let fileSlice = index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                            fileSlice = fileSlice.filter((file) => !oldFiles.includes(file.path))
                            return oldFiles.concat(fileSlice.map((file) => file.path))
                          })
                        } else {
                          setSelectedFiles([file.path])
                        }
                      }
                    }}>
                    <div className="place-items-center flex align-center gap-6">
                      <Button
                        size="icon"
                        variant="secondary"
                        className={cn(
                          "rounded-lg [&_svg]:size-5 pointer-events-none",
                          file.isFolder
                            ? "[&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]"
                            : "[&_svg]:text-[#9747FF]! bg-[#E7DDFF] hover:bg-[#E7DDFF]",
                        )}>
                        {file.isFolder ? <IconFolder /> : <FileTypeIcon name={file.name} />}
                      </Button>
                      <span className="text-[#333333] truncate">{file.name}</span>
                    </div>

                    <div className="text-[#08091B]">
                      <Tooltip>
                        <TooltipTrigger>{!file.isFolder && dayjs().to(file.uploadDate)}</TooltipTrigger>
                        <TooltipContent>{dayjs(file.uploadDate).tz(dayjs.tz.guess()).format("lll")}</TooltipContent>
                      </Tooltip>
                    </div>

                    <div className="flex gap-2 items-center">
                      {file.isIngested !== null ? (
                        <Tooltip>
                          <TooltipTrigger className="[&_svg]:size-5">
                            {file.isIngested ? (
                              <IconCircleCheckFilled />
                            ) : (
                              <IconRefresh className="animate-spin direction-reverse" />
                            )}
                          </TooltipTrigger>
                          <TooltipContent>
                            {file.isIngested ? "File successfully indexed" : "Currently indexing file"}
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        <span className="size-5 px-2.5" />
                      )}

                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-[#828282] size-5 px-2"
                            onClick={(e) => e.stopPropagation()}>
                            <IconDots className="size-5" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent align="end" className="flex flex-col w-40 p-1 rounded-xl">
                          {!file.isFolder && (
                            <Button
                              className="justify-start gap-4 p-2 rounded-xl"
                              variant="ghost"
                              disabled={isDownloading}
                              onClick={(e) => {
                                e.stopPropagation()
                                download([file.path])
                              }}>
                              {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
                              Download
                            </Button>
                          )}
                          <DeleteConfirmation paths={[file.path]} handleDelete={handleDelete}>
                            <Button
                              className="justify-start p-2 gap-4 rounded-xl text-red-600 hover:text-red-600"
                              variant="ghost"
                              disabled={isDownloading}
                              onClick={(e) => e.stopPropagation()}>
                              <IconTrash />
                              Delete
                            </Button>
                          </DeleteConfirmation>
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
        <DialogFooter className="p-4 border-t">
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              variant="primary"
              onClick={async () => {
                const files = [] as File[]
                for (const file of selectedFiles) {
                  const content = await apiClient
                    .post("knowledge-base-document/download", {
                      json: { keys: [file] },
                    })
                    .blob()
                  files.push(new File([content], file.split("/").at(-1), { type: content.type }))
                }
                onPick(files)
              }}>
              Select
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Breadcrumbs({ path, setPath }: { path: string[]; setPath: (path: string[]) => void }) {
  return (
    <DialogTitle className="flex items-center gap-2 text-xl font-semibold text-[#333333] capitalize">
      <Button
        size="sm"
        variant="link"
        className="font-semibold text-base w-min px-0"
        onClick={() => setPath([path.at(0)])}>
        Documents
      </Button>
      {path.slice(1).map((part, idx) => (
        <Fragment key={part}>
          <IconChevronsRight className="size-6 stroke-[1.5]" />
          <Button
            variant="link"
            size="sm"
            className="font-semibold text-base w-min px-0"
            onClick={() => setPath(path.slice(0, idx + 2))}>
            {part}
          </Button>
        </Fragment>
      ))}
    </DialogTitle>
  )
}
