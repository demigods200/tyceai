import { Fragment, useEffect, useMemo, useState } from "react"
import useDocxFile from "@/hooks/use-docx-file"
import { useFileList } from "@/hooks/use-file-list"
import { S3Folder } from "@/services/allServices"
import type { S3File } from "@/types/s3"
import type { DialogProps } from "@radix-ui/react-dialog"
import {
  IconAlertCircle,
  IconArrowDown,
  IconArrowUp,
  IconChevronsRight,
  IconDots,
  IconFolder,
  IconLoader2,
  IconRefresh,
  IconSearch,
  IconX,
} from "@tabler/icons-react"
import { useQueryClient } from "@tanstack/react-query"

import dayjs from "@/lib/dayjs"
import { debounce } from "@/lib/functions"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { ScrollArea } from "../ui/scroll-area"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type SelectionMode = "files" | "folders"

type Props = {
  multiple?: boolean
  convertDocx?: boolean
  selectionMode: SelectionMode
  accept?: string[]
  onPick: (files?: S3File[], paths?: string[], meta?: { kind: SelectionMode }) => void
} & DialogProps

export default function KnowledgeBaseSelector({
  multiple,
  onPick,
  convertDocx,
  selectionMode,
  accept,
  ...props
}: Props) {
  const [selectedFiles, setSelectedFiles] = useState<string[]>([])
  const [currentPath, setCurrentPath] = useState<string[]>([])
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("")
  const { files, isLoading } = useFileList({
    path: currentPath,
    sort,
    query: debouncedSearchQuery,
  })
  const { openDocxFile, docxDocumentId } = useDocxFile({
    callback(documentId) {
      onOpenChange(false)
      onPick([{ documentId, name: "", path: "" } as S3File])
    },
  })
  const queryClient = useQueryClient()

  const debouncedSetQuery = useMemo(() => debounce(setDebouncedSearchQuery, 300), [])

  // Invalidate queries when dialog opens
  useEffect(() => {
    if (props.open) {
      queryClient.invalidateQueries({ queryKey: ["files"] })
    }
  }, [props.open, queryClient])

  const onOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedFiles([])
      setCurrentPath([])
      setSearchQuery("")
      setDebouncedSearchQuery("")
    }
    props.onOpenChange?.(open)
  }

  return (
    <Dialog {...props} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5/6 lg:max-w-3/5 h-[90dvh] flex flex-col gap-0 p-0" aria-describedby={undefined}>
        <DialogHeader className="px-6">
          {debouncedSearchQuery ? (
            <DialogTitle className="text-base font-semibold text-[#333333] capitalize py-1.5">
              Search Results
            </DialogTitle>
          ) : (
            <Breadcrumbs path={currentPath} setPath={setCurrentPath} maxCrumbs={4} />
          )}
        </DialogHeader>
        <div className="flex-1 p-6 bg-[#F6F7F8]">
          <div className="relative">
            <IconSearch className="absolute top-1/2 -translate-y-1/2 size-8 p-2 mx-2" />
            <Input
              value={searchQuery}
              placeholder="Search a file or folder"
              onChange={(e) => {
                setSearchQuery(e.currentTarget.value)
                debouncedSetQuery(e.currentTarget.value)
              }}
              className="focus:ring-0! focus:ring-offset-0! rounded-full h-12 mb-4 px-4 pl-10"
              autoFocus
            />
            {debouncedSearchQuery && (
              <Button
                size="icon"
                variant="ghost"
                className="absolute top-1/2 right-1 -translate-y-1/2 size-8 p-2 mx-2 rounded-full"
                onClick={() => {
                  setSearchQuery("")
                  setDebouncedSearchQuery("")
                }}>
                <IconX />
              </Button>
            )}
          </div>
          <div className="flex flex-col gap-3 bg-white py-4 rounded-2xl">
            <div
              className={cn("grid gap-6 items-center py-2 px-8 border-b border-neutral-200 grid-cols-[3fr_1fr_auto]")}>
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
                Last Updated
                {sort.updateDate && (sort.updateDate === "asc" ? <IconArrowUp /> : <IconArrowDown />)}
              </Button>
              <div className="w-10"></div>
            </div>

            <ScrollArea className="h-[calc(90dvh_-_350px)] px-6">
              {isLoading &&
                Array.from({ length: 5 })
                  .fill(null)
                  .map((_, idx) => (
                    <div
                      key={idx}
                      className={cn("grid gap-6 items-center py-3 px-2 select-none grid-cols-[3fr_1fr_auto]")}>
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
                files.map((file, i) => {
                  const isAccepted = file.isFolder || !accept || accept.includes(file.name.split(".").at(-1)!)
                  return (
                    <div
                      data-testid="kb-selector-file-item"
                      key={file.documentId}
                      className={cn(
                        "grid grid-cols-[3fr_1fr_50px] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer",
                        selectedFiles.includes(file.documentId) ? "bg-primary/10" : "hover:bg-[#f2f2f2]",
                        !isAccepted && "opacity-50",
                      )}
                      onDoubleClick={(e) => {
                        e.preventDefault()
                        if (file.isFolder) {
                          setSelectedFiles([])
                          setCurrentPath(file.path.split("/"))
                        } else if (!multiple && isAccepted) {
                          if (file.path.endsWith(".docx") && convertDocx) {
                            openDocxFile({ documentId: file.documentId, filePath: file.path })
                          } else {
                            onOpenChange(false)
                            onPick([file])
                          }
                        } else {
                          onOpenChange(false)
                          onPick([file])
                        }
                        setSearchQuery("")
                        setDebouncedSearchQuery("")
                      }}
                      onClick={(e) => {
                        e.preventDefault()
                        if (!isAccepted) {
                          return
                        }
                        if (
                          (selectionMode == "files" && file.isFolder) ||
                          (selectionMode == "folders" && !file.isFolder)
                        ) {
                          return
                        }
                        if (!e.shiftKey && !e.metaKey) {
                          if (selectedFiles.includes(file.documentId)) {
                            setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.documentId))
                          } else {
                            setSelectedFiles([file.documentId])
                          }
                        }
                        if (e.metaKey) {
                          if (selectedFiles.includes(file.documentId)) {
                            setSelectedFiles((oldFiles) => oldFiles.filter((fl) => fl !== file.documentId))
                          } else {
                            setSelectedFiles((oldFiles) => oldFiles.concat([file.documentId]))
                          }
                        }
                        if (e.shiftKey) {
                          const lastSelectedFile = selectedFiles.at(-1)
                          if (lastSelectedFile) {
                            setSelectedFiles((oldFiles) => {
                              const index = files.findIndex((file) => file.documentId === lastSelectedFile)
                              let fileSlice =
                                index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                              fileSlice = fileSlice.filter((file) => !oldFiles.includes(file.documentId))
                              return oldFiles.concat(fileSlice.map((file) => file.documentId))
                            })
                          } else {
                            setSelectedFiles([file.documentId])
                          }
                        }
                      }}>
                      <div className="place-items-center flex align-center gap-6 @container">
                        <Button
                          size="icon"
                          variant="secondary"
                          className={cn(
                            "rounded-lg min-w-12 [&_svg]:size-5 pointer-events-none",
                            file.isFolder
                              ? "[&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]"
                              : "[&_svg]:text-[#9747FF]! bg-[#E7DDFF] hover:bg-[#E7DDFF]",
                          )}>
                          {file.documentId === docxDocumentId ? (
                            <IconLoader2 className="animate-spin" />
                          ) : file.isFolder ? (
                            <IconFolder />
                          ) : (
                            <FileTypeIcon name={file.name} />
                          )}
                        </Button>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="text-[#333333] truncate max-w-[100cqi]">{file.name}</span>
                          </TooltipTrigger>
                          <TooltipContent>{file.name}</TooltipContent>
                        </Tooltip>
                      </div>

                      <div className="pl-1 text-[#08091B]">
                        <Tooltip>
                          <TooltipTrigger className="cursor-pointer">
                            {!file.isFolder && dayjs().to(file.uploadDate)}
                          </TooltipTrigger>
                          <TooltipContent>{dayjs(file.uploadDate).tz(dayjs.tz.guess()).format("lll")}</TooltipContent>
                        </Tooltip>
                      </div>

                      <div className="flex gap-2 items-center">
                        {file.ingestionStatus === "ingesting" || file.ingestionStatus === "pending" ? (
                          <Tooltip>
                            <TooltipTrigger className="[&_svg]:size-5">
                              <IconRefresh className="animate-spin direction-reverse" />
                            </TooltipTrigger>
                            <TooltipContent>Indexing file for search...</TooltipContent>
                          </Tooltip>
                        ) : file.ingestionStatus === "failed" ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <IconAlertCircle />
                            </TooltipTrigger>
                            <TooltipContent>Failed to index file for Search</TooltipContent>
                          </Tooltip>
                        ) : (
                          <span className="size-5 px-2.5" />
                        )}
                      </div>
                    </div>
                  )
                })}
            </ScrollArea>
          </div>
        </div>
        <DialogFooter className="p-4 border-t">
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
          <Button
            variant="primary"
            onClick={() => {
              if (!multiple && selectionMode === "files") {
                const selectedDocumentId = selectedFiles.at(0)
                if (selectedDocumentId) {
                  const selectedFile = files.find((file) => file.documentId === selectedDocumentId)
                  if (selectedFile && selectedFile.path.endsWith(".docx") && convertDocx) {
                    return openDocxFile({
                      documentId: selectedFile.documentId,
                      filePath: selectedFile.path,
                    })
                  }
                }
              }
              if (selectionMode === "folders") {
                let paths: string[] = []
                if (selectedFiles.length > 0) {
                  // map documentIds to paths
                  paths = selectedFiles.map(
                    (documentId) => files.find((file) => file.documentId === documentId)?.path || "",
                  )
                } else {
                  paths = [`${currentPath.join("/")}/`]
                }
                onPick([], paths, { kind: selectionMode })
                onOpenChange(false)
                return
              }
              onOpenChange(false)
              onPick(
                selectedFiles
                  .map((documentId) => files.find((file) => file.documentId === documentId))
                  .filter((file): file is S3File => file !== undefined),
                [],
                { kind: selectionMode },
              )
            }}>
            {selectionMode == "files" ? "Select" : selectedFiles.length === 0 ? "Select All" : "Select Folders"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Breadcrumbs({
  path,
  setPath,
  maxCrumbs,
}: {
  path: string[]
  setPath: (path: string[]) => void
  maxCrumbs: number
}) {
  return (
    <DialogTitle className="flex items-center gap-2 text-base font-semibold text-[#333333] capitalize">
      <Button
        size="sm"
        variant="link"
        className="font-semibold text-base w-min px-0"
        onClick={() => setPath([path.at(0)!])}>
        Documents
      </Button>
      {path.length > maxCrumbs && (
        <>
          <IconChevronsRight className="size-6 stroke-[1.5]" />
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <IconDots />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="flex flex-col max-h-min p-1 w-max rounded-xl" align="start">
              {path.slice(1, -maxCrumbs + 2).map((part, idx) => (
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex-1 p-2 justify-start"
                  onClick={() => setPath(path.slice(0, idx + 2))}>
                  {part}
                </Button>
              ))}
            </PopoverContent>
          </Popover>
        </>
      )}
      {path.slice(path.length > maxCrumbs ? -maxCrumbs + 2 : 1).map((part, idx) => (
        <Fragment key={part}>
          <IconChevronsRight className="size-6 stroke-[1.5]" />
          <Button
            variant="link"
            size="sm"
            className="font-semibold text-base w-min px-0"
            onClick={() => setPath(path.slice(0, path.length > 5 ? path.length - 2 + idx : idx + 2))}>
            {part}
          </Button>
        </Fragment>
      ))}
    </DialogTitle>
  )
}
