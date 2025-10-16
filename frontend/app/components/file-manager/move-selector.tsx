import { Fragment, useEffect, useState } from "react"
import { useFileList } from "@/hooks/use-file-list"
import { S3Folder } from "@/services/allServices"
import type { S3File } from "@/types/s3"
import type { DialogProps } from "@radix-ui/react-dialog"
import { IconArrowDown, IconArrowUp, IconChevronsRight, IconFolder } from "@tabler/icons-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import dayjs from "@/lib/dayjs"
import apiClient from "@/lib/ky"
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

// Remove trailing slash from path
function stripTrailingSlash(path: string): string {
  return path.replace(/\/$/, "")
}

export default function MoveSelector({ children, sourceFiles, onMove, ...props }: Props) {
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null)
  const firstFile = sourceFiles[0]
  const initialPath = firstFile ? stripTrailingSlash(firstFile.path).split("/").slice(0, -1) : [S3Folder.DOCUMENTS]
  const [currentPath, setCurrentPath] = useState(initialPath.length > 0 ? initialPath : [S3Folder.DOCUMENTS])
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const { files, isLoading } = useFileList({ path: currentPath, sort })
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()

  // Reset currentPath when sourceFiles changes (after a move operation)
  useEffect(() => {
    if (firstFile) {
      const newPath = stripTrailingSlash(firstFile.path).split("/").slice(0, -1)
      setCurrentPath(newPath.length > 0 ? newPath : [S3Folder.DOCUMENTS])
      setSelectedFolder(null) // Also reset selected folder
    }
  }, [firstFile?.path])

  // Sync with external open prop
  useEffect(() => {
    if (props.open && firstFile) {
      const newPath = stripTrailingSlash(firstFile.path).split("/").slice(0, -1)
      setCurrentPath(newPath.length > 0 ? newPath : [S3Folder.DOCUMENTS])
      setOpen(true)
    }
  }, [props.open, firstFile?.path])

  const { mutate: moveDocumentsOrFolders, isPending: isMoving } = useMutation({
    mutationFn: async ({ filesToMove, destinationFolder }: { filesToMove: S3File[]; destinationFolder: string }) => {
      const movePromises = filesToMove.map(async (file) => {
        const newVirtualPath = `${destinationFolder}/${file.name}`
        return apiClient.post("kb-document/rename", {
          json: {
            document_id: file.documentId,
            new_virtual_path: newVirtualPath,
          },
        })
      })

      await Promise.all(movePromises)
    },
    onSuccess: (_, variables) => {
      // Convert source path string to array for proper query key matching
      if (firstFile) {
        const sourcePathArray = stripTrailingSlash(firstFile.path).split("/").slice(0, -1)
        queryClient.invalidateQueries({ queryKey: ["files", sourcePathArray] })
      }

      const destinationPathArray = stripTrailingSlash(variables.destinationFolder).split("/")
      queryClient.invalidateQueries({ queryKey: ["files", destinationPathArray] })

      onMove(variables.destinationFolder)
      const itemCount = variables.filesToMove.length
      toast.success(`${itemCount} ${itemCount === 1 ? "item" : "items"} moved successfully`)
    },
    onError: (error) => {
      console.error("Move failed:", error)
      toast.error("Failed to move items")
    },
  })

  // Filter to show only folders and exclude the source folders and their children
  const sourceDocumentIds = sourceFiles.map((f) => f.documentId)
  const hasFolderInSelection = sourceFiles.some((f) => f.isFolder)

  const folders = files.filter((file) => {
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
      const selectedFolderData = folders.find((f) => f.documentId === selectedFolder)
      if (selectedFolderData) {
        destinationPath = `${destinationPath}/${selectedFolderData.name}`
      }
    }
    if (sourceFiles.length > 0) moveDocumentsOrFolders({ filesToMove: sourceFiles, destinationFolder: destinationPath })
    onOpenChange(false)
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
                        <TooltipContent>{dayjs(folder.uploadDate).tz(dayjs.tz.guess()).format("lll")}</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
        <DialogFooter className="p-4 border-t">
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant="primary"
            onClick={handleMove}
            disabled={isMoving} // Can move to current folder even if no subfolder is selected
          >
            Move
          </Button>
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
        onClick={() => setPath([path.at(0)!])}>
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
