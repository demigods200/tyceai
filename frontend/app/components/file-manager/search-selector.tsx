import { Fragment, useEffect, useMemo, useRef, useState } from "react"
import { useFileList } from "@/hooks/use-file-list"
import type { S3File } from "@/types/s3"
import type { DialogProps } from "@radix-ui/react-dialog"
import {
  IconArrowDown,
  IconArrowUp,
  IconBook,
  IconChevronDown,
  IconChevronsRight,
  IconChevronUp,
  IconDots,
  IconFolder,
  IconHome,
  IconSearch,
  IconX,
} from "@tabler/icons-react"
import { useQueryClient } from "@tanstack/react-query"

import { DRIVES, getDriveName } from "@/lib/constants"
import dayjs from "@/lib/dayjs"
import { debounce } from "@/lib/functions"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import { Button } from "../ui/button"
import { Checkbox } from "../ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible"
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { Input } from "../ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { ScrollArea } from "../ui/scroll-area"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type SelectedItem = {
  documentId: string
  path: string
  name: string
  isFolder: boolean
}

type Props = {
  onPick: (paths: string[]) => void
} & DialogProps

export default function SearchSelector({ onPick, ...props }: Props) {
  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([])
  const [currentPath, setCurrentPath] = useState<string[]>([])
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("")
  const [scopeExpanded, setScopeExpanded] = useState(false)

  const { files: allFiles, isLoading } = useFileList({
    path: currentPath,
    sort,
    query: debouncedSearchQuery,
  })

  // Filter out attachments folder
  const files = useMemo(() => allFiles.filter((file) => !file.path.startsWith("attachments")), [allFiles])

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

  const toggleSelection = (file: S3File) => {
    setSelectedItems((old) => {
      const exists = old.some((f) => f.documentId === file.documentId)
      if (exists) {
        return old.filter((f) => f.documentId !== file.documentId)
      }
      return [...old, { documentId: file.documentId, path: file.path, name: file.name, isFolder: file.isFolder }]
    })
  }

  const isItemSelected = (documentId: string) => {
    return selectedItems.some((f) => f.documentId === documentId)
  }

  const handleReset = () => {
    setSelectedItems([])
  }

  const handleSelect = () => {
    let paths: string[] = []
    if (selectedItems.length > 0) {
      paths = selectedItems.map((item) => item.path)
    } else if (currentPath.length === 0) {
      // At root level with no selection: search all by using both drives
      paths = [`${DRIVES.PERSONAL.path}/`, `${DRIVES.SHARED.path}/`]
    } else {
      // In a subfolder: use current path
      paths = [`${currentPath.join("/")}/`]
    }
    onPick(paths)
    onOpenChange(false)
  }

  // Format path for display (e.g., "documents/Folder/Subfolder" -> "Personal / Folder / Subfolder")
  const formatPathDisplay = (path: string) => {
    const parts = path.split("/").filter(Boolean)
    if (parts.length > 0) {
      parts[0] = getDriveName(parts[0])
    }
    return parts.join(" / ") || "All"
  }

  const getCurrentFolderName = () => {
    const filteredPath = currentPath.filter(Boolean)
    if (filteredPath.length === 0) return "All"
    if (filteredPath.length === 1) return getDriveName(filteredPath[0])
    return filteredPath[filteredPath.length - 1]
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
                  <IconBook className="size-5 text-[#333333]" />
                  <span className="text-sm font-medium text-[#333333] py-1">
                    {(() => {
                      if (selectedItems.length === 0) return `Searching in ${getCurrentFolderName()}`
                      const folderCount = selectedItems.filter((item) => item.isFolder).length
                      const fileCount = selectedItems.filter((item) => !item.isFolder).length
                      const parts: string[] = []
                      if (folderCount > 0) parts.push(`${folderCount} folder${folderCount !== 1 ? "s" : ""}`)
                      if (fileCount > 0) parts.push(`${fileCount} file${fileCount !== 1 ? "s" : ""}`)
                      return `Searching in ${parts.join(" and ")}`
                    })()}
                  </span>
                  {scopeExpanded ? (
                    <IconChevronUp className="size-4 text-[#828282]" />
                  ) : (
                    <IconChevronDown className="size-4 text-[#828282]" />
                  )}
                </Button>
              </CollapsibleTrigger>
              {selectedItems.length > 0 && (
                <Button variant="ghost" size="sm" className="text-xs text-[#828282] h-auto p-1" onClick={handleReset}>
                  Reset
                </Button>
              )}
            </div>
            <CollapsibleContent>
              <div className="max-h-24 sm:max-h-32 md:max-h-40 overflow-y-auto">
                {selectedItems.length === 0 ? (
                  <p className="text-sm text-[#828282] pl-11">No folders selected. All folders will be searched.</p>
                ) : (
                  <div className="flex flex-col">
                    {selectedItems.map((item) => (
                      <div
                        key={item.documentId}
                        className="text-sm text-[#333333] pl-11 cursor-pointer hover:underline"
                        onClick={() => {
                          const parts = item.path.split("/").filter(Boolean)
                          // Go to parent folder for both files and folders
                          parts.pop()
                          setCurrentPath(parts)
                        }}>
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
              className={cn(
                "grid gap-6 items-center py-2 px-8 border-b border-neutral-200 grid-cols-[40px_3fr_1fr_40px]",
              )}>
              <div className="flex items-center justify-center">
                <Checkbox
                  checked={(() => {
                    // On root page, check virtual drives
                    if (currentPath.length === 0 && !debouncedSearchQuery) {
                      const driveIds = ["drive-documents", "drive-shared-drives"]
                      return driveIds.every((id) => isItemSelected(id))
                    }
                    // Otherwise check all items (folders and files)
                    return files.length > 0 && files.every((f) => isItemSelected(f.documentId))
                  })()}
                  onCheckedChange={(checked) => {
                    // On root page, handle virtual drives
                    if (currentPath.length === 0 && !debouncedSearchQuery) {
                      const virtualDrives = [
                        {
                          name: DRIVES.PERSONAL.name,
                          path: `${DRIVES.PERSONAL.path}/`,
                          documentId: "drive-documents",
                          isFolder: true,
                        },
                        {
                          name: DRIVES.SHARED.name,
                          path: `${DRIVES.SHARED.path}/`,
                          documentId: "drive-shared-drives",
                          isFolder: true,
                        },
                      ]
                      if (checked) {
                        const newItems = virtualDrives
                          .filter((d) => !isItemSelected(d.documentId))
                          .map((d) => ({
                            documentId: d.documentId,
                            path: d.path,
                            name: d.name,
                            isFolder: d.isFolder,
                          }))
                        setSelectedItems((old) => [...old, ...newItems])
                      } else {
                        const driveIds = new Set(virtualDrives.map((d) => d.documentId))
                        setSelectedItems((old) => old.filter((item) => !driveIds.has(item.documentId)))
                      }
                      return
                    }
                    if (checked) {
                      // Select all visible items (folders and files)
                      const newItems = files
                        .filter((f) => !isItemSelected(f.documentId))
                        .map((f) => ({
                          documentId: f.documentId,
                          path: f.path,
                          name: f.name,
                          isFolder: f.isFolder,
                        }))
                      setSelectedItems((old) => [...old, ...newItems])
                    } else {
                      // Deselect all visible items
                      const visibleIds = new Set(files.map((f) => f.documentId))
                      setSelectedItems((old) => old.filter((item) => !visibleIds.has(item.documentId)))
                    }
                  }}
                  className="cursor-pointer border-primary data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
              </div>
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
              {currentPath.length === 0 && !debouncedSearchQuery && (
                <>
                  {[
                    { name: DRIVES.PERSONAL.name, path: `${DRIVES.PERSONAL.path}/`, documentId: "drive-documents" },
                    { name: DRIVES.SHARED.name, path: `${DRIVES.SHARED.path}/`, documentId: "drive-shared-drives" },
                  ].map((drive) => {
                    const isSelected = isItemSelected(drive.documentId)
                    return (
                      <div
                        key={drive.path}
                        className="grid grid-cols-[40px_3fr_1fr_40px] gap-6 items-center py-3 px-2 rounded-lg select-none hover:bg-[#f2f2f2] cursor-pointer"
                        onClick={() =>
                          toggleSelection({
                            documentId: drive.documentId,
                            path: drive.path,
                            name: drive.name,
                            isFolder: true,
                          } as S3File)
                        }
                        onDoubleClick={() => setCurrentPath([drive.path.replace(/\/$/, '')])}>
                        <div
                          className="flex items-center justify-center"
                          onClick={(e) => e.stopPropagation()}
                          onDoubleClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() =>
                              toggleSelection({
                                documentId: drive.documentId,
                                path: drive.path,
                                name: drive.name,
                                isFolder: true,
                              } as S3File)
                            }
                            className="cursor-pointer border-primary data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                          />
                        </div>
                        <div className="place-items-center flex align-center gap-6">
                          <Button
                            size="icon"
                            variant="secondary"
                            className="rounded-lg min-w-12 [&_svg]:size-5 pointer-events-none [&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]">
                            <IconFolder />
                          </Button>
                          <span className="text-[#333333]">{drive.name}</span>
                        </div>
                        <div />
                        <div className="w-10" />
                      </div>
                    )
                  })}
                </>
              )}

              {isLoading &&
                currentPath.length > 0 &&
                Array.from({ length: 5 })
                  .fill(null)
                  .map((_, idx) => (
                    <div
                      key={idx}
                      className={cn("grid gap-6 items-center py-3 px-2 select-none grid-cols-[40px_3fr_1fr_40px]")}>
                      <Skeleton className="size-4 rounded-sm bg-neutral-300" />
                      <div className="place-items-center flex align-center gap-6">
                        <Skeleton className="size-10 rounded-md bg-neutral-300 select-none" />
                        <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                      </div>
                      <div className="text-[#828282]">
                        <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
                      </div>
                      <Skeleton className="size-5 rounded-sm bg-neutral-300" />
                    </div>
                  ))}

              {!isLoading &&
                (currentPath.length > 0 || debouncedSearchQuery) &&
                files.map((file) => {
                  const isSelected = isItemSelected(file.documentId)
                  const isSelectable = file.isFolder
                  return (
                    <div
                      data-testid="search-folder-selector-item"
                      key={file.documentId}
                      className={cn(
                        "grid grid-cols-[40px_3fr_1fr_40px] gap-6 items-center py-3 px-2 rounded-lg select-none",
                        isSelectable ? "hover:bg-[#f2f2f2] cursor-pointer" : "opacity-50 cursor-default",
                      )}
                      onClick={() => isSelectable && toggleSelection(file)}
                      onDoubleClick={(e) => {
                        e.preventDefault()
                        if (file.isFolder) {
                          setCurrentPath(file.path.split("/").filter(Boolean))
                        }
                        setSearchQuery("")
                        setDebouncedSearchQuery("")
                      }}>
                      <div
                        className="flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => e.stopPropagation()}>
                        {isSelectable ? (
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => toggleSelection(file)}
                            className="cursor-pointer border-primary data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                          />
                        ) : (
                          <div className="size-4" />
                        )}
                      </div>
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
                          {file.isFolder ? <IconFolder /> : <FileTypeIcon name={file.name} />}
                        </Button>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              className={cn(
                                "truncate max-w-[100cqi]",
                                isSelectable ? "text-[#333333]" : "text-[#828282]",
                              )}>
                              {file.name}
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            <div className="flex flex-col gap-1">
                              <span className="font-medium">{file.name}</span>
                              <span className="text-xs text-muted-foreground">
                                {formatPathDisplay(file.path.split("/").slice(0, -1).join("/"))}
                              </span>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </div>

                      <div className={cn("pl-1", isSelectable ? "text-[#08091B]" : "text-[#828282]")}>
                        <Tooltip>
                          <TooltipTrigger className="cursor-pointer">
                            {!file.isFolder && dayjs().to(file.uploadDate)}
                          </TooltipTrigger>
                          <TooltipContent>{dayjs(file.uploadDate).tz(dayjs.tz.guess()).format("lll")}</TooltipContent>
                        </Tooltip>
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
          <Button variant="primary" onClick={handleSelect}>
            {selectedItems.length === 0 ? "Select All" : "Select Items"}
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
        </div>{" "}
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
