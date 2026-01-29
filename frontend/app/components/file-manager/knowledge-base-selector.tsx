import { Fragment, useEffect, useMemo, useState } from "react"
import useDocxFile from "@/hooks/use-docx-file"
import { useFileList } from "@/hooks/use-file-list"
import type { S3File } from "@/types/s3"
import type { DialogProps } from "@radix-ui/react-dialog"
import {
  IconAlertCircle,
  IconArrowDown,
  IconArrowUp,
  IconChevronDown,
  IconChevronsRight,
  IconChevronUp,
  IconDots,
  IconFolder,
  IconHome,
  IconLoader2,
  IconPaperclip,
  IconRefresh,
  IconSearch,
  IconUsers,
  IconX,
} from "@tabler/icons-react"
import { useQueryClient } from "@tanstack/react-query"

import { DRIVES, getDriveName } from "@/lib/constants"
import dayjs from "@/lib/dayjs"
import { debounce } from "@/lib/functions"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { ScrollArea } from "../ui/scroll-area"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type SelectionMode = "files" | "folders" | "both"

export type SelectedItem = {
  documentId: string
  path: string
  name: string
  isFolder: boolean
  isLongDocument?: boolean
}

type Props = {
  multiple?: boolean
  convertDocx?: boolean
  selectionMode: SelectionMode
  accept?: string[]
  initialSelectedItems?: SelectedItem[]
  onPick: (items: SelectedItem[]) => void
} & DialogProps

export default function KnowledgeBaseSelector({
  multiple,
  onPick,
  convertDocx,
  selectionMode,
  accept,
  initialSelectedItems,
  ...props
}: Props) {
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([])
  const [currentPath, setCurrentPath] = useState<string[]>([])
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("")
  const [scopeExpanded, setScopeExpanded] = useState(false)

  // Initialize selectedItems from prop when dialog opens
  useEffect(() => {
    if (props.open && initialSelectedItems) {
      setSelectedItems(initialSelectedItems)
      if (initialSelectedItems.length > 0) {
        setScopeExpanded(true)
      }
    }
  }, [props.open, initialSelectedItems])

  const { files, isLoading } = useFileList({
    path: currentPath,
    sort,
    query: debouncedSearchQuery,
  })

  const isAtRoot = currentPath.length === 0 && !debouncedSearchQuery
  const { openDocxFile, docxDocumentId } = useDocxFile({
    callback(documentId) {
      onOpenChange(false)
      onPick([{ documentId, name: "", path: "", isFolder: false }])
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
      setSelectedItems([])
      setCurrentPath([])
      setSearchQuery("")
      setDebouncedSearchQuery("")
      setScopeExpanded(false)
    }
    props.onOpenChange?.(open)
  }

  const isSelectable = (file: S3File) => {
    if (selectionMode === "both") return true
    if (selectionMode === "files" && !file.isFolder) return true
    if (selectionMode === "folders" && file.isFolder) return true
    return false
  }

  const isItemSelected = (file: { documentId: string; path: string; isFolder: boolean }) => {
    if (file.isFolder) {
      return selectedItems.some((item) => item.isFolder && item.path === file.path)
    }
    return selectedItems.some((item) => item.documentId === file.documentId)
  }

  const toggleSelection = (file: S3File) => {
    setSelectedItems((old) => {
      const exists = file.isFolder
        ? old.some((f) => f.isFolder && f.path === file.path)
        : old.some((f) => f.documentId === file.documentId)

      const newItem = {
        documentId: file.documentId,
        path: file.path,
        name: file.name,
        isFolder: file.isFolder,
        isLongDocument: file.isLongDocument,
      }

      // Single selection mode: replace selection or deselect if clicking same item
      if (!multiple) {
        return exists ? [] : [newItem]
      }

      // Multiple selection mode: toggle item in list
      if (exists) {
        return file.isFolder
          ? old.filter((f) => !(f.isFolder && f.path === file.path))
          : old.filter((f) => f.documentId !== file.documentId)
      }
      return [...old, newItem]
    })
  }

  const formatPathDisplay = (path: string) => {
    const parts = path.split("/").filter(Boolean)
    if (parts.length > 0) {
      parts[0] = getDriveName(parts[0])
    }
    return parts.join(" / ") || "All"
  }

  const getSelectionSummary = () => {
    const fileCount = selectedItems.filter((item) => !item.isFolder).length
    const folderCount = selectedItems.filter((item) => item.isFolder).length
    const parts: string[] = []
    if (fileCount > 0) parts.push(`${fileCount} file${fileCount !== 1 ? "s" : ""}`)
    if (folderCount > 0) parts.push(`${folderCount} folder${folderCount !== 1 ? "s" : ""}`)
    return parts.length > 0 ? parts.join(", ") : "No items selected"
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
        <div className="flex-1 flex flex-col p-6 bg-[#F6F7F8] overflow-hidden">
          <div className="relative">
            <IconSearch className="absolute top-1/2 -translate-y-1/2 size-8 p-2 mx-2" />
            <Input
              value={searchQuery}
              placeholder="Search a file or folder"
              onChange={(e) => {
                setSearchQuery(e.currentTarget.value)
                debouncedSetQuery(e.currentTarget.value)
              }}
              className="focus:ring-0! focus:ring-offset-0! rounded-full h-12 px-4 pl-10"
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

          <Collapsible open={scopeExpanded} onOpenChange={setScopeExpanded} className="mb-4">
            <div className="flex items-center justify-between rounded-lg px-4 pt-2">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2 p-0 h-auto hover:bg-transparent">
                  <IconPaperclip className="size-5 text-[#333333]" />
                  <span className="text-sm font-medium text-[#333333] py-1">{getSelectionSummary()}</span>
                  {scopeExpanded ? (
                    <IconChevronUp className="size-4 text-[#828282]" />
                  ) : (
                    <IconChevronDown className="size-4 text-[#828282]" />
                  )}
                </Button>
              </CollapsibleTrigger>
              {selectedItems.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-[#828282] h-auto p-1"
                  onClick={() => setSelectedItems([])}>
                  Reset
                </Button>
              )}
            </div>
            <CollapsibleContent>
              <div className="max-h-[4.5rem] overflow-y-auto">
                {selectedItems.length === 0 ? (
                  <p className="text-sm text-[#828282] pl-11">No items selected.</p>
                ) : (
                  <div className="flex flex-col">
                    {selectedItems.map((item) => (
                      <div
                        key={item.documentId}
                        className="text-sm text-[#333333] pl-11 py-0.5 cursor-pointer hover:underline flex items-center gap-2"
                        onClick={() => {
                          const parts = item.path.split("/").filter(Boolean)
                          parts.pop()
                          setCurrentPath(parts)
                        }}>
                        {item.isFolder ? (
                          <IconFolder className="size-4 text-primary" />
                        ) : (
                          <FileTypeIcon name={item.name} className="size-4" />
                        )}
                        {formatPathDisplay(item.path)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>

          <div className="flex flex-col flex-1 min-h-0 gap-3 bg-white py-4 rounded-2xl">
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

            <ScrollArea className="flex-1 px-6">
              {/* Root drive selection */}
              {isAtRoot &&
                [
                  {
                    name: DRIVES.PERSONAL.name,
                    path: DRIVES.PERSONAL.path,
                    documentId: "drive-documents",
                    icon: IconFolder,
                  },
                  {
                    name: DRIVES.SHARED.name,
                    path: DRIVES.SHARED.path,
                    documentId: "drive-shared-drives",
                    icon: IconUsers,
                  },
                ].map((drive) => {
                  const DriveIcon = drive.icon
                  return (
                    <div
                      data-testid="kb-selector-file-item"
                      key={drive.documentId}
                      className={cn(
                        "grid grid-cols-[3fr_1fr_50px] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer hover:bg-[#f2f2f2]",
                      )}
                      onDoubleClick={(e) => {
                        e.preventDefault()
                        setCurrentPath([drive.path])
                      }}
                      onClick={(e) => {
                        e.preventDefault()
                        // For folders mode or both mode, allow selecting root drives
                        if (selectionMode === "folders" || selectionMode === "both") {
                          toggleSelection({
                            documentId: drive.documentId,
                            name: drive.name,
                            path: `${drive.path}/`,
                            isFolder: true,
                          } as S3File)
                        }
                      }}>
                      <div className="place-items-center flex align-center gap-6 @container">
                        <Button
                          size="icon"
                          variant="secondary"
                          className="rounded-lg min-w-12 [&_svg]:size-5 pointer-events-none [&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]">
                          <DriveIcon />
                        </Button>
                        <span className="text-[#333333] truncate max-w-[100cqi]">{drive.name}</span>
                      </div>
                      <div className="pl-1 text-[#08091B]">—</div>
                      <div className="flex gap-2 items-center">
                        <span className="size-5 px-2.5" />
                      </div>
                    </div>
                  )
                })}

              {isLoading &&
                currentPath.length > 0 &&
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

              {/* Table Rows - only show when not at root or when searching */}
              {!isLoading &&
                (currentPath.length > 0 || debouncedSearchQuery) &&
                files.map((file, i) => {
                  const isAccepted = file.isFolder || !accept || accept.includes(file.name.split(".").at(-1)!)
                  const canSelect = isAccepted && isSelectable(file)
                  return (
                    <div
                      data-testid="kb-selector-file-item"
                      key={file.documentId}
                      className={cn(
                        "grid grid-cols-[3fr_1fr_50px] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer",
                        isItemSelected(file) ? "bg-primary/10" : "hover:bg-[#f2f2f2]",
                        // Only grey out files that don't match the accept filter (folders are always navigable)
                        !file.isFolder && !isAccepted && "opacity-50",
                      )}
                      onDoubleClick={(e) => {
                        e.preventDefault()
                        if (file.isFolder) {
                          setCurrentPath(file.path.split("/").filter(Boolean))
                        } else if (!multiple && isAccepted) {
                          if (file.path.endsWith(".docx") && convertDocx) {
                            openDocxFile({ documentId: file.documentId, filePath: file.path })
                          } else {
                            onOpenChange(false)
                            onPick([
                              {
                                documentId: file.documentId,
                                path: file.path,
                                name: file.name,
                                isFolder: file.isFolder,
                                isLongDocument: file.isLongDocument,
                              },
                            ])
                          }
                        }
                        setSearchQuery("")
                        setDebouncedSearchQuery("")
                      }}
                      onClick={(e) => {
                        e.preventDefault()
                        if (!canSelect) {
                          return
                        }
                        // Single selection mode: just toggle selection
                        if (!multiple) {
                          toggleSelection(file)
                          return
                        }
                        // Multiple selection mode: support shift+click and cmd+click
                        if (!e.shiftKey && !e.metaKey) {
                          toggleSelection(file)
                        }
                        if (e.metaKey) {
                          toggleSelection(file)
                        }
                        if (e.shiftKey) {
                          const lastSelectedItem = selectedItems.at(-1)
                          if (lastSelectedItem) {
                            const lastIndex = files.findIndex((f) => f.documentId === lastSelectedItem.documentId)
                            if (lastIndex !== -1) {
                              const start = Math.min(lastIndex, i)
                              const end = Math.max(lastIndex, i)
                              const rangeFiles = files.slice(start, end + 1).filter((f) => isSelectable(f))
                              setSelectedItems((old) => {
                                const existingIds = new Set(old.map((item) => item.documentId))
                                const newItems = rangeFiles
                                  .filter((f) => !existingIds.has(f.documentId))
                                  .map((f) => ({
                                    documentId: f.documentId,
                                    path: f.path,
                                    name: f.name,
                                    isFolder: f.isFolder,
                                    isLongDocument: f.isLongDocument,
                                  }))
                                return [...old, ...newItems]
                              })
                            }
                          } else {
                            toggleSelection(file)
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
              // Handle DOCX conversion for single file selection
              if (!multiple && selectedItems.length === 1) {
                const selectedItem = selectedItems[0]
                if (!selectedItem.isFolder && selectedItem.path.endsWith(".docx") && convertDocx) {
                  return openDocxFile({
                    documentId: selectedItem.documentId,
                    filePath: selectedItem.path,
                  })
                }
              }
              onPick(selectedItems)
              onOpenChange(false)
            }}>
            {selectedItems.length === 0
              ? "Select"
              : `Select ${selectedItems.length} item${selectedItems.length !== 1 ? "s" : ""}`}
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
  const driveName = getDriveName(path[0])

  return (
    <DialogTitle className="flex items-center gap-2 text-base font-semibold text-[#333333] capitalize overflow-hidden min-w-0">
      <Button size="icon" variant="ghost" className="size-10 [&_svg]:size-7 shrink-0" onClick={() => setPath([])}>
        <div className="flex items-center gap-2 text-xl font-semibold text-[#333333]">
          <IconHome style={{ width: "1.75rem", height: "1.75rem" }} />
        </div>
      </Button>
      {path.length > 0 && (
        <>
          <IconChevronsRight className="size-6 stroke-[1.5] shrink-0" />
          <Button
            size="sm"
            variant="link"
            className="font-semibold text-base w-min px-0 shrink-0"
            onClick={() => setPath([path.at(0)!])}>
            {driveName}
          </Button>
        </>
      )}
      {path.length > maxCrumbs && (
        <>
          <IconChevronsRight className="size-6 stroke-[1.5] shrink-0" />
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8 shrink-0">
                <IconDots />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="flex flex-col max-h-min p-1 w-max rounded-xl" align="start">
              {path.slice(1, -maxCrumbs + 2).map((part, idx) => (
                <Button
                  key={part}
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
          <IconChevronsRight className="size-6 stroke-[1.5] shrink-0" />
          <Button
            variant="link"
            size="sm"
            className="font-semibold text-base px-0 truncate min-w-0"
            onClick={() => setPath(path.slice(0, path.length > 5 ? path.length - 2 + idx : idx + 2))}>
            {part}
          </Button>
        </Fragment>
      ))}
    </DialogTitle>
  )
}
