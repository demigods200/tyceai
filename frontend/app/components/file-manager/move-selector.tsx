import { Fragment, useEffect, useState } from "react"
import { useFileList } from "@/hooks/use-file-list"
import { useMoveFiles } from "@/hooks/use-move-files"
import { S3Folder } from "@/services/allServices"
import type { S3File } from "@/types/s3"
import type { DialogProps } from "@radix-ui/react-dialog"
import { IconArrowDown, IconArrowUp, IconChevronsRight, IconFolder, IconHome, IconUsers } from "@tabler/icons-react"

import dayjs from "@/lib/dayjs"
import { stripTrailingSlash } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"

type Props = {
  sourceFiles: S3File[]
  onMove: (path?: string) => void
} & DialogProps

export default function MoveSelector({ children, sourceFiles, onMove, ...props }: Props) {
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null)
  const firstFile = sourceFiles[0]
  const initialPath = firstFile ? stripTrailingSlash(firstFile.path).split("/").slice(0, -1) : []
  const [currentPath, setCurrentPath] = useState(initialPath)
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })

  // Determine if we're at root level (showing Personal and Shared Drives)
  const isAtRoot = currentPath.length === 0

  const { files, isLoading } = useFileList({ path: currentPath, sort })
  const [open, setOpen] = useState(false)

  const { mutate: moveDocumentsOrFolders, isPending: isMoving } = useMoveFiles({
    onSuccess: (destinationFolder) => onMove(destinationFolder),
  })

  // Reset to initial path when dialog opens
  useEffect(() => {
    if (props.open && firstFile) {
      const newPath = stripTrailingSlash(firstFile.path).split("/").slice(0, -1)
      setCurrentPath(newPath)
      setSelectedFolder(null)
      setOpen(true)
    }
  }, [props.open, firstFile?.path])

  // Filter to show only folders and exclude the source folders and their children
  const sourceDocumentIds = sourceFiles.map((f) => f.documentId)
  const hasFolderInSelection = sourceFiles.some((f) => f.isFolder)

  const folders = isAtRoot
    ? [] // Root folders are handled separately
    : files.filter((file) => {
        if (!file.isFolder) return false
        if (sourceDocumentIds.includes(file.documentId)) return false

        // Prevent moving folder into its own children
        if (hasFolderInSelection) {
          const targetPath = currentPath.concat([file.name]).join("/")
          // Check if target path is inside any of the source folders
          return !sourceFiles.some(
            (sourceFile) => sourceFile.isFolder && targetPath.startsWith(stripTrailingSlash(sourceFile.path) + "/"),
          )
        }

        return true
      })

  const onOpenChange = (open: boolean) => {
    if (!open) {
      setSelectedFolder(null)
      onMove()
    }
    setOpen(open)
    props.onOpenChange?.(open)
  }

  const handleMove = () => {
    let destinationPath = currentPath.join("/")

    if (selectedFolder) {
      // If at root level and a folder is selected, it's one of the root drives
      if (isAtRoot) {
        destinationPath = selectedFolder === "personal" ? S3Folder.DOCUMENTS : "shared-drives"
      } else {
        const selectedFolderData = folders.find((f) => f.documentId === selectedFolder)
        if (selectedFolderData) {
          destinationPath = `${destinationPath}/${selectedFolderData.name}`
        }
      }
    }

    if (sourceFiles.length > 0) moveDocumentsOrFolders({ filesToMove: sourceFiles, destinationFolder: destinationPath })
    onOpenChange(false)
  }

  // Check if user is trying to move to the same location
  const isSameLocation = () => {
    if (!firstFile) return true

    const sourcePath = stripTrailingSlash(firstFile.path).split("/").slice(0, -1).join("/")
    let destinationPath = currentPath.join("/")

    if (selectedFolder) {
      if (isAtRoot) {
        destinationPath = selectedFolder === "personal" ? S3Folder.DOCUMENTS : "shared-drives"
      } else {
        const selectedFolderData = folders.find((f) => f.documentId === selectedFolder)
        if (selectedFolderData) {
          destinationPath = `${destinationPath}/${selectedFolderData.name}`
        }
      }
    }

    return sourcePath === destinationPath
  }

  return (
    <Dialog {...props} open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        className="min-w-5/6 lg:min-w-3/5 h-[90dvh] flex flex-col gap-0 p-0"
        aria-describedby={undefined}
        onClick={(e) => e.stopPropagation()}>
        <div className="px-6">
          <DialogHeader>
            <Breadcrumbs path={currentPath} setPath={setCurrentPath} />
          </DialogHeader>
        </div>
        <div className="flex-1 overflow-y-auto p-6 bg-[#F6F7F8]">
          <div className="flex flex-col gap-3 bg-white py-4 px-6 rounded-2xl">
            {/* Root Level: Show Personal and Shared Drives */}
            {isAtRoot ? (
              <div className="flex flex-col gap-3">
                {/* Personal Drive */}
                <div
                  className={cn(
                    "grid grid-cols-[1.5fr_1fr] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer",
                    selectedFolder === "personal" ? "bg-primary/10" : "hover:bg-[#f2f2f2]",
                  )}
                  onDoubleClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setSelectedFolder(null)
                    setCurrentPath([S3Folder.DOCUMENTS])
                  }}
                  onClick={(e) => {
                    e.preventDefault()
                    setSelectedFolder(selectedFolder === "personal" ? null : "personal")
                  }}>
                  <div className="place-items-center flex align-center gap-6 @container">
                    <Button
                      size="icon"
                      variant="secondary"
                      className="rounded-lg min-w-12 [&_svg]:size-5 pointer-events-none [&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]">
                      <IconFolder />
                    </Button>
                    <span className="text-[#333333] truncate max-w-[100cqi]">Personal</span>
                  </div>
                  <div className="pl-1 text-[#08091B]">—</div>
                </div>

                {/* Shared Drives */}
                <div
                  className={cn(
                    "grid grid-cols-[1.5fr_1fr] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer",
                    selectedFolder === "shared-drives" ? "bg-primary/10" : "hover:bg-[#f2f2f2]",
                  )}
                  onDoubleClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setSelectedFolder(null)
                    setCurrentPath(["shared-drives"])
                  }}
                  onClick={(e) => {
                    e.preventDefault()
                    setSelectedFolder(selectedFolder === "shared-drives" ? null : "shared-drives")
                  }}>
                  <div className="place-items-center flex align-center gap-6 @container">
                    <Button
                      size="icon"
                      variant="secondary"
                      className="rounded-lg min-w-12 [&_svg]:size-5 pointer-events-none [&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]">
                      <IconUsers />
                    </Button>
                    <span className="text-[#333333] truncate max-w-[100cqi]">Shared Drives</span>
                  </div>
                  <div className="pl-1 text-[#08091B]">—</div>
                </div>
              </div>
            ) : (
              <>
                {/* Header for folder list */}
                <div className={cn("grid gap-6 items-center p-2 border-b border-neutral-200 grid-cols-[1.5fr_1fr]")}>
                  <Button
                    className="text-[#4f4f4f] font-medium flex items-center gap-2 max-w-min p-0"
                    variant="link"
                    onClick={() => {
                      setSort((old) => ({ name: old.name === "desc" ? "asc" : "desc" }))
                    }}>
                    Folder Name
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
                </div>

                <div>
                  {isLoading &&
                    Array.from({ length: 3 })
                      .fill(null)
                      .map((_, idx) => (
                        <div
                          key={idx}
                          className={cn("grid gap-6 items-center py-3 px-2 select-none grid-cols-[1.5fr_1fr]")}>
                          <div className="place-items-center flex align-center gap-6">
                            <Skeleton className="size-10 rounded-md bg-neutral-300 select-none" />
                            <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                          </div>
                          <div className="text-[#828282]">
                            <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
                          </div>
                        </div>
                      ))}

                  {!isLoading && folders.length === 0 && (
                    <div className="flex flex-col gap-2 items-center justify-center min-h-[200px] text-gray-500">
                      <IconFolder />
                      <p className="text-sm">No folders in this location</p>
                    </div>
                  )}

                  {/* Folder Rows */}
                  {!isLoading &&
                    folders.map((folder) => (
                      <div
                        key={folder.documentId}
                        className={cn(
                          "grid grid-cols-[1.5fr_1fr] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer",
                          selectedFolder === folder.documentId ? "bg-primary/10" : "hover:bg-[#f2f2f2]",
                        )}
                        onDoubleClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setSelectedFolder(null)
                          setCurrentPath(currentPath.concat([folder.name]))
                        }}
                        onClick={(e) => {
                          e.preventDefault()
                          setSelectedFolder(folder.documentId === selectedFolder ? null : folder.documentId)
                        }}>
                        <div className="place-items-center flex align-center gap-6 @container">
                          <Button
                            size="icon"
                            variant="secondary"
                            className="rounded-lg min-w-12 [&_svg]:size-5 pointer-events-none [&_svg]:text-primary! bg-[#EAF2FF] hover:bg-[#EAF2FF]">
                            <IconFolder />
                          </Button>
                          <span className="text-[#333333] truncate max-w-[100cqi]">{folder.name}</span>
                        </div>

                        <div className="pl-1 text-[#08091B]">
                          <Tooltip>
                            <TooltipTrigger className="cursor-pointer">{dayjs().to(folder.uploadDate)}</TooltipTrigger>
                            <TooltipContent>
                              {dayjs(folder.uploadDate).tz(dayjs.tz.guess()).format("lll")}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
        </div>
        <DialogFooter className="p-4 border-t">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button variant="primary" onClick={handleMove} disabled={isMoving || isSameLocation()}>
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Breadcrumbs({ path, setPath }: { path: string[]; setPath: (path: string[]) => void }) {
  const isAtRoot = path.length === 0

  if (isAtRoot) {
    return (
      <DialogTitle className="flex items-center gap-2 text-xl font-semibold text-[#333333]">
        <IconHome className="size-5" />
        <span className="text-lg">Select Destination</span>
      </DialogTitle>
    )
  }

  const rootLabel = path[0] === "shared-drives" ? "Shared Drives" : "Personal"

  return (
    <DialogTitle className="flex items-center gap-2 text-xl font-semibold text-[#333333] capitalize">
      <Button
        size="sm"
        variant="link"
        className="font-semibold text-base w-min px-0 flex items-center gap-2"
        onClick={() => setPath([])}>
        <IconHome className="size-4" />
      </Button>
      <IconChevronsRight className="size-6 stroke-[1.5]" />
      <Button
        size="sm"
        variant="link"
        className="font-semibold text-base w-min px-0"
        onClick={() => setPath([path[0]])}>
        {rootLabel}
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
