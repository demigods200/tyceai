import { useEffect, useLayoutEffect, useRef, useState } from "react"
import useDocxFile from "@/hooks/use-docx-file"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileList } from "@/hooks/use-file-list"
import { useFileOperations } from "@/hooks/use-file-operations"
import { useMoveFiles } from "@/hooks/use-move-files"
import useWorkspace from "@/hooks/use-workspace"
import { S3Folder, S3FolderExtensions } from "@/services/allServices"
import type { S3File } from "@/types/s3"
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area"
import * as Sentry from "@sentry/react-router"
import {
  IconArrowDown,
  IconArrowForward,
  IconArrowUp,
  IconCloudUpload,
  IconDots,
  IconDownload,
  IconFolder,
  IconLoader2,
  IconRefresh,
  IconRestore,
  IconSelectAll,
  IconTrash,
  IconX,
} from "@tabler/icons-react"
import { useDropzone } from "react-dropzone"
import { useNavigate, useSearchParams } from "react-router"

import dayjs from "@/lib/dayjs"
import { formatFileSize, stripTrailingSlash } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import DeleteConfirmation from "../file-manager/delete-confirmation"
import FileTypeIcon from "../icons/file-type-icon"
import TyceIcon from "../icons/tyce-icon"
import { Button } from "../ui/button"
import { ScrollArea } from "../ui/scroll-area"
import { Skeleton } from "../ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { FileActions } from "./file-action"
import FileContextMenu from "./file-context-menu"
import MoveSelector from "./move-selector"

type Props = {
  path: string[]
  selection?: string[]
  setSelection?: React.Dispatch<React.SetStateAction<string[]>>
  draggedFiles?: S3File[]
  setDraggedFiles?: React.Dispatch<React.SetStateAction<S3File[]>>
}

export default function FileList({ path, selection, setSelection, draggedFiles, setDraggedFiles }: Props) {
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const [rightClickedFile, setRightClickedFile] = useState<S3File | undefined>()
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null)
  const isDraggingFiles = draggedFiles && draggedFiles.length > 0
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const query = searchParams.get("q") ?? ""

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    noClick: true,
    disabled: Boolean(query) || isDraggingFiles,
    onDrop(files) {
      handleFileUpload(files, path)
    },
  })

  const { openTab } = useWorkspace()
  const { openDocxFile, docxPath } = useDocxFile({ callback: (documentId) => openTab({ documentId }) })
  const { download, isDownloading } = useDownloadFile()
  const { handleDelete, handleFileUpload, handleRetryIngestion } = useFileOperations(path)
  const { files, error, isLoading, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = useFileList({
    path,
    sort,
    query,
  })
  const { mutate: moveFiles } = useMoveFiles({ onSuccess: () => setSelection?.([]) })

  const scrollContainerRef = useRef<React.ComponentRef<typeof ScrollAreaPrimitive.Viewport>>(null)
  const scrollPositionRef = useRef<number>(0)
  const prevPathRef = useRef<string[]>(path)

  // Filter selected files when files list is updated
  useEffect(() => {
    if (selection && setSelection) {
      const availableDocumentIds = files.map((file) => file.documentId)
      const filteredSelection = selection.filter((documentId) => availableDocumentIds.includes(documentId))

      if (filteredSelection.length !== selection.length) {
        setSelection(filteredSelection)
      }
    }
  }, [files, selection, setSelection])

  // Reset scroll position when path changes
  useEffect(() => {
    if (!hasNextPage) return
    scrollPositionRef.current = 0
    prevPathRef.current = path
    const el = scrollContainerRef.current
    if (el) {
      el.scrollTo({ top: 0, behavior: "instant" })
    }
  }, [path])

  useLayoutEffect(() => {
    if (!hasNextPage) return
    const el = scrollContainerRef.current
    if (!el) return
    // Only restore scroll position if we're refetching the same folder (not a new query)
    // Check that path hasn't changed to avoid restoring scroll from previous folder
    const pathUnchanged = JSON.stringify(prevPathRef.current) === JSON.stringify(path)
    if (!isRefetching && scrollPositionRef.current > 0 && pathUnchanged) {
      el.scrollTo({ top: scrollPositionRef.current, behavior: "instant" })
    }
  }, [isRefetching, files, path])

  function removeFromSelected(documentId: string) {
    setSelection?.((old) => old.filter((oldDocumentId) => oldDocumentId !== documentId))
  }

  function canDropOnFolder(targetFolder: S3File, filesToMove: S3File[]): boolean {
    if (!targetFolder.isFolder) return false
    // Cannot drop a file/folder onto itself
    if (filesToMove.some((f) => f.documentId === targetFolder.documentId)) return false
    // Cannot drop a folder into its own children
    const targetPath = stripTrailingSlash(targetFolder.path)
    for (const file of filesToMove) {
      if (file.isFolder && targetPath.startsWith(stripTrailingSlash(file.path) + "/")) {
        return false
      }
    }
    return true
  }

  function handleDragStart(e: React.DragEvent, file: S3File) {
    // If the dragged file is in selection, drag all selected files; otherwise drag just this file
    const filesToDrag = selection?.includes(file.documentId)
      ? files.filter((f) => selection.includes(f.documentId))
      : [file]

    setDraggedFiles?.(filesToDrag)

    // Set drag data
    e.dataTransfer.effectAllowed = "move"
    e.dataTransfer.setData("text/plain", filesToDrag.map((f) => f.documentId).join(","))

    // Create custom drag image
    const dragPreview = document.createElement("div")
    dragPreview.className = "bg-primary text-white px-3 py-1.5 rounded-lg text-sm font-medium shadow-lg"
    dragPreview.textContent = filesToDrag.length > 1 ? `${filesToDrag.length} items` : filesToDrag[0].name
    dragPreview.style.position = "absolute"
    dragPreview.style.top = "-1000px"
    document.body.appendChild(dragPreview)
    e.dataTransfer.setDragImage(dragPreview, 0, 0)
    setTimeout(() => document.body.removeChild(dragPreview), 0)
  }

  function handleDragEnd() {
    setDraggedFiles?.([])
    setDragOverFolderId(null)
  }

  function handleDragOver(e: React.DragEvent, folder: S3File) {
    if (!isDraggingFiles || !draggedFiles) return
    if (!canDropOnFolder(folder, draggedFiles)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = "move"
    if (dragOverFolderId !== folder.documentId) {
      setDragOverFolderId(folder.documentId)
    }
  }

  function handleDragLeave(e: React.DragEvent) {
    const relatedTarget = e.relatedTarget as HTMLElement | null
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setDragOverFolderId(null)
    }
  }

  function handleDrop(e: React.DragEvent, targetFolder: S3File) {
    e.preventDefault()
    setDragOverFolderId(null)

    if (!draggedFiles || draggedFiles.length === 0) return
    if (!canDropOnFolder(targetFolder, draggedFiles)) return

    const destinationPath = stripTrailingSlash(targetFolder.path)
    moveFiles({ filesToMove: draggedFiles, destinationFolder: destinationPath })
    setDraggedFiles?.([])
  }

  if (error) {
    Sentry.captureException(error)
    return (
      <main>
        <div className="flex flex-col border border-zinc-200 rounded-2xl items-center justify-center gap-3 focus-visible:outline-none h-[calc(100dvh_-_120px)]">
          <Button size="icon" className="size-10 mb-12 bg-primary [&_svg]:scale-140 pointer-events-none scale-200">
            <TyceIcon fill="white" />
          </Button>
          <b className="font-semibold text-2xl">Something went wrong</b>
          <p className="font-light text-2xl text-center">
            We’re working on the problem right away.
            <br />
            Please refresh Tyce to try again.
          </p>
          <Button variant="primary" className="px-3 py-2 mt-8" onClick={() => window.location.reload()}>
            Refresh Tyce
          </Button>
        </div>
      </main>
    )
  }

  // Get selected files for context menu
  const selectedFiles = selection?.map((id) => files.find((f) => f.documentId === id)) ?? []
  const filteredFiles = [...selectedFiles, rightClickedFile].filter(Boolean) as S3File[]

  return (
    <main>
      <FileContextMenu
        files={filteredFiles}
        path={path}
        onDelete={removeFromSelected}
        onOpenChange={() => setRightClickedFile(undefined)}>
        <div
          {...getRootProps({
            role: "list",
            className:
              "flex flex-col relative rounded-2xl bg-white py-2 border border-zinc-200 gap-3 focus-visible:outline-none",
          })}>
          <input {...getInputProps()} />
          {isDragActive && (
            <div className="absolute inset-0 bg-[#EAF2FF] bg-opacity-80 backdrop-blur-xs border border-dashed border-[#0061FD] flex flex-col gap-2 items-center justify-center text-[#0061FD] rounded-lg">
              <IconCloudUpload />
              <p className="text-sm">Drop your files here</p>
            </div>
          )}

          {/* Table Header */}
          <div className="grid grid-cols-[3fr_1fr_0.5fr_50px] gap-6 items-center py-1 px-3 border-b border-neutral-200 mx-6">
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
              Last updated
              {sort.updateDate && (sort.updateDate === "asc" ? <IconArrowUp /> : <IconArrowDown />)}
            </Button>
            <div className="text-[#4f4f4f] text-sm font-medium">File size</div>
            <div className="w-10"></div>
          </div>

          <ScrollArea
            ref={scrollContainerRef}
            className="h-[calc(100dvh_-_200px)] px-6"
            viewportClassName="[&>div]:h-full"
            onScroll={(e) => {
              if (!hasNextPage || isFetchingNextPage) return
              if (e.currentTarget.scrollTop > 0) {
                scrollPositionRef.current = e.currentTarget.scrollTop
              }
              const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
              // Load more when user is within 200px of bottom
              if (scrollHeight - scrollTop - clientHeight < 200) {
                fetchNextPage()
              }
            }}>
            {isLoading &&
              Array.from({ length: 5 })
                .fill(null)
                .map((_, idx) => (
                  <div key={idx} className={cn("grid grid-cols-[3fr_1fr_0.5fr_50px] gap-6 items-center py-3 px-2")}>
                    <div className="place-items-center flex align-center gap-6">
                      <Button
                        size="icon"
                        variant="secondary"
                        className="rounded-lg [&_svg]:size-5 pointer-events-none"
                        asChild>
                        <Skeleton className="rounded-md bg-neutral-300! select-none" />
                      </Button>
                      <Skeleton className="h-5 w-2/3 bg-neutral-300 select-none" />
                    </div>
                    <div className="text-[#828282]">
                      <Skeleton className="h-5 w-1/4 bg-neutral-300 select-none" />
                    </div>
                    <div className="text-[#828282]">
                      <Skeleton className="h-5 w-16 bg-neutral-300 select-none" />
                    </div>
                    <div>
                      <Button variant="ghost" size="icon" className="text-[#828282] size-5">
                        <IconDots className="size-5" />
                      </Button>
                    </div>
                  </div>
                ))}
            {!isLoading &&
              files.length === 0 &&
              !isDragActive &&
              (query ? (
                <div className="flex flex-col gap-2 items-center justify-center h-full">
                  <p className="text-xl font-bold">No matching results</p>
                  <p>Try another search query</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2 items-center justify-center min-h-full">
                  <IconCloudUpload />
                  <p className="text-sm">Drag & Drop your files here</p>
                  <p className="text-sm">or</p>
                  <Button variant="link" className="h-4 px-2 [&_svg]:size-6 w-min justify-start relative underline">
                    <input
                      type="file"
                      className="absolute inset-0 opacity-0 file:cursor-pointer"
                      title=""
                      onChange={(e) => handleFileUpload(e.target.files ?? [], path)}
                      multiple
                      accept={S3FolderExtensions[S3Folder.DOCUMENTS]?.map((ext) => `.${ext}`).join(",")}
                    />
                    Upload File
                  </Button>
                </div>
              ))}

            {/* Table Rows */}
            {!isLoading &&
              files.map((file, i, files) => {
                const isSelected = selection?.includes(file.documentId)
                const isPrevSelected = selection?.includes(files.at(i - 1)?.documentId ?? "") && i > 0
                const isNextSelected = selection?.includes(files.at(i + 1)?.documentId ?? "") && i < files.length - 1
                const isDragOver = dragOverFolderId === file.documentId
                const isBeingDragged = isDraggingFiles && draggedFiles?.some((f) => f.documentId === file.documentId)

                return (
                  <div
                    key={file.documentId}
                    role="listitem"
                    draggable
                    onDragStart={(e) => handleDragStart(e, file)}
                    onDragEnd={handleDragEnd}
                    {...(file.isFolder && {
                      onDragOver: (e: React.DragEvent<HTMLDivElement>) => handleDragOver(e, file),
                      onDragLeave: handleDragLeave,
                      onDrop: (e: React.DragEvent<HTMLDivElement>) => handleDrop(e, file),
                    })}
                    onContextMenu={() => {
                      const documentId = file.documentId
                      if (documentId && selectedFiles.length === 0) {
                        setRightClickedFile(files.find((f) => f.documentId === documentId))
                      }
                    }}
                    aria-description={file.name}
                    className={cn(
                      "grid grid-cols-[3fr_1fr_0.5fr_50px] gap-6 items-center py-3 px-2 rounded-lg select-none cursor-pointer transition-[border-radius]",
                      isSelected ? "bg-primary/10" : "hover:bg-[#f2f2f2] data-[state=open]:bg-[#f2f2f2]",
                      isSelected && isPrevSelected && "rounded-t-none",
                      isSelected && isNextSelected && "rounded-b-none",
                      isDragOver && "bg-primary/20 ",
                      isBeingDragged && "opacity-50",
                    )}
                    onDoubleClick={async (e) => {
                      e.preventDefault()
                      if (e.metaKey || e.shiftKey || e.ctrlKey) {
                        return
                      }
                      if (file.isFolder) {
                        setSelection?.([])
                        const folderPath = file.path.split("/").slice(1, -1).join("/")
                        if (file.path.startsWith("team-drives/")) {
                          navigate("/files/team-drives/" + folderPath)
                        } else {
                          navigate("/files/" + folderPath)
                        }
                      } else if (file.name.endsWith(".docx")) {
                        openDocxFile({ documentId: file.documentId, filePath: file.path })
                      } else {
                        openTab({ documentId: file.documentId, mode: "editor" })
                      }
                    }}
                    onClick={(e) => {
                      e.preventDefault()
                      if (!selection || !setSelection) {
                        return
                      }
                      if (!e.shiftKey && !e.metaKey) {
                        if (selection.includes(file.documentId)) {
                          removeFromSelected(file.documentId)
                        } else {
                          setSelection([file.documentId])
                        }
                      }
                      if (e.metaKey) {
                        if (selection.includes(file.documentId)) {
                          removeFromSelected(file.documentId)
                        } else {
                          setSelection((oldFiles) => oldFiles.concat([file.documentId]))
                        }
                      }
                      if (e.shiftKey) {
                        const lastSelectedFile = selection.at(-1)
                        if (lastSelectedFile) {
                          setSelection((oldFiles) => {
                            const index = files.findIndex((file) => file.documentId === lastSelectedFile)
                            let fileSlice = index > i ? files.slice(i, index + 1) : files.slice(index, i + 1).reverse()
                            fileSlice = fileSlice.filter((file) => !oldFiles.includes(file.documentId))
                            return oldFiles.concat(fileSlice.map((file) => file.documentId))
                          })
                        } else {
                          setSelection([file.documentId])
                        }
                      }
                    }}>
                    <div className="place-items-center flex align-center gap-6 @container">
                      <div
                        className={cn(
                          "size-12 min-w-12 flex items-center justify-center rounded-md [&_svg]:size-5",
                          file.isFolder ? "[&_svg]:text-primary bg-[#EAF2FF]" : "[&_svg]:text-[#9747FF] bg-[#E7DDFF]",
                        )}>
                        {file.path === docxPath ? (
                          <IconLoader2 className="animate-spin" />
                        ) : file.isFolder ? (
                          <IconFolder />
                        ) : (
                          <FileTypeIcon name={file.name} />
                        )}
                      </div>
                      <span className="text-[#08091B] truncate max-w-[100cqi]" title={file.name}>
                        {file.name}
                      </span>
                    </div>

                    <div className="text-[#08091B]">
                      <Tooltip disableHoverableContent>
                        <TooltipTrigger className="cursor-pointer">
                          {!file.isFolder && dayjs().to(file.uploadDate)}
                        </TooltipTrigger>
                        <TooltipContent>{dayjs(file.uploadDate).tz(dayjs.tz.guess()).format("lll")}</TooltipContent>
                      </Tooltip>
                    </div>

                    <div className="text-[#08091B]">{formatFileSize(file.size)}</div>

                    <div className="flex gap-2 items-center">
                      {file.ingestionStatus === "ingesting" || file.ingestionStatus === "pending" ? (
                        <Tooltip disableHoverableContent>
                          <TooltipTrigger className="[&_svg]:size-5">
                            <IconRefresh className="animate-spin direction-reverse" data-testid="spinner-ingestion" />
                          </TooltipTrigger>
                          <TooltipContent>Indexing file for search...</TooltipContent>
                        </Tooltip>
                      ) : file.ingestionStatus === "failed" ? (
                        <Tooltip disableHoverableContent>
                          <TooltipTrigger asChild>
                            <button
                              data-testid="retry-ingestion"
                              className="[&_svg]:size-5 cursor-pointer hover:opacity-70 transition-opacity"
                              onClick={async (e) => {
                                e.stopPropagation()
                                await handleRetryIngestion(file.documentId)
                              }}>
                              <IconRestore className="text-red-500" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>Indexing failed - click to retry</TooltipContent>
                        </Tooltip>
                      ) : (
                        <span className="size-5 px-2.5" />
                      )}
                      <FileActions file={file} path={path} onDelete={removeFromSelected} />
                    </div>
                  </div>
                )
              })}
            {isFetchingNextPage && (
              <div className="flex justify-center items-center py-4">
                <IconLoader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            )}
          </ScrollArea>
        </div>
      </FileContextMenu>

      {selection && selection.length > 0 && (
        <div className="flex items-center gap-2 fixed bottom-0 mb-12 left-1/2 -translate-x-1/2 bg-primary text-white rounded-xl p-2 tabular-nums animate-in slide-in-from-bottom fade-in transition-all">
          <Button size="icon" variant="ghost" className="size-8 hover:text-primary" onClick={() => setSelection?.([])}>
            <IconX />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 hover:text-primary mr-2"
            onClick={() => setSelection?.(files.map((file) => file.documentId))}>
            <IconSelectAll />
          </Button>
          {selection.length} item{selection.length > 1 && "s"} selected
          <MoveSelector sourceFiles={selectedFiles.filter(Boolean) as S3File[]} onMove={() => setSelection?.([])}>
            <Button size="icon" variant="ghost" disabled={isDownloading} className="size-8 hover:text-primary ml-2">
              <IconArrowForward />
            </Button>
          </MoveSelector>
          <DeleteConfirmation
            documentIds={selection}
            filenames={selection.map((documentId) => files.find((file) => file.documentId === documentId)?.name || "")}
            handleDelete={(documentIds) => handleDelete(documentIds, removeFromSelected)}>
            <Button size="icon" variant="ghost" disabled={isDownloading} className="size-8 hover:text-primary">
              <IconTrash />
            </Button>
          </DeleteConfirmation>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 hover:text-primary"
            disabled={isDownloading}
            onClick={() => download(selection)}>
            {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
          </Button>
        </div>
      )}
    </main>
  )
}
