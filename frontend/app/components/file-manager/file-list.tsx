import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import useDocxFile from "@/hooks/use-docx-file"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileList } from "@/hooks/use-file-list"
import { useFileOperations } from "@/hooks/use-file-operations"
import { useMoveFiles } from "@/hooks/use-move-files"
import useWorkspace from "@/hooks/use-workspace"
import { S3Folder, S3FolderExtensions } from "@/services/allServices"
import { useFileStore } from "@/stores/file-store"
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
  IconLoader2,
  IconSelectAll,
  IconTrash,
  IconX,
} from "@tabler/icons-react"
import { useDropzone } from "react-dropzone"
import { useLocation, useSearchParams } from "react-router"
import { useShallow } from "zustand/react/shallow"

import { stripTrailingSlash } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import DeleteConfirmation from "../file-manager/delete-confirmation"
import TyceIcon from "../icons/tyce-icon"
import { Button } from "../ui/button"
import { ScrollArea } from "../ui/scroll-area"
import { Skeleton } from "../ui/skeleton"
import { FileActions } from "./file-action"
import FileContextMenu from "./file-context-menu"
import { FileListItem } from "./file-list-item"
import MoveSelector from "./move-selector"

function FileList() {
  const location = useLocation()
  const pathname = location.pathname
  // Memoize path to prevent unnecessary re-renders and effect triggers
  const path = useMemo(() => {
    const decoded = decodeURI(pathname).split("/")
    decoded.splice(0, 2, S3Folder.DOCUMENTS)
    return decoded
  }, [pathname])

  // Use a single selector with shallow comparison to prevent unnecessary re-renders
  const { selection, setSelection, draggedFiles, setDraggedFiles, clearSelection } = useFileStore(
    useShallow((state) => ({
      selection: state.selection,
      setSelection: state.setSelection,
      draggedFiles: state.draggedFiles,
      setDraggedFiles: state.setDraggedFiles,
      clearSelection: state.clearSelection,
    })),
  )

  console.log("re-render")
  const [sort, setSort] = useState<{ [k: string]: "asc" | "desc" }>({ updateDate: "desc" })
  const [rightClickedFile, setRightClickedFile] = useState<S3File | undefined>()
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null)
  const isDraggingFiles = Boolean(draggedFiles && draggedFiles.length > 0)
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
  const { mutate: moveFiles } = useMoveFiles({ onSuccess: () => clearSelection() })

  const scrollContainerRef = useRef<React.ComponentRef<typeof ScrollAreaPrimitive.Viewport>>(null)
  const scrollPositionRef = useRef<number>(0)
  const prevPathRef = useRef<string[]>(path)

  // Filter selected files when files list is updated
  useEffect(() => {
    const availableDocumentIds = files.map((file) => file.documentId)
    const filteredSelection = selection.filter((documentId) => availableDocumentIds.includes(documentId))

    if (filteredSelection.length !== selection.length) {
      setSelection(filteredSelection)
    }
  }, [files, selection, setSelection])

  // Reset scroll position when path changes
  useEffect(() => {
    console.log("path", path)
    scrollPositionRef.current = 0
    prevPathRef.current = path
    const el = scrollContainerRef.current
    if (el) {
      el.scrollTo({ top: 0, behavior: "instant" })
    }
  }, [path])

  useLayoutEffect(() => {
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
    setSelection((old) => old.filter((oldDocumentId) => oldDocumentId !== documentId))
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
    const filesToDrag = selection.includes(file.documentId)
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
  const selectedFiles = (selection?.map((id) => files.find((f) => f.documentId === id)) ?? []) as (S3File | undefined)[]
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
              files.map((file, i) => (
                <FileListItem
                  key={file.documentId}
                  file={file}
                  index={i}
                  files={files}
                  selection={selection}
                  setSelection={setSelection}
                  dragOverFolderId={dragOverFolderId}
                  isDraggingFiles={isDraggingFiles}
                  draggedFiles={draggedFiles}
                  path={path}
                  docxPath={docxPath}
                  openDocxFile={openDocxFile}
                  openTab={openTab}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  setRightClickedFile={setRightClickedFile}
                  selectedFiles={selectedFiles}
                  removeFromSelected={removeFromSelected}
                  handleRetryIngestion={handleRetryIngestion}
                />
              ))}
            {isFetchingNextPage && (
              <div className="flex justify-center items-center py-4">
                <IconLoader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            )}
          </ScrollArea>
        </div>
      </FileContextMenu>

      {selection.length > 0 && (
        <div className="flex items-center gap-2 fixed bottom-0 mb-12 left-1/2 -translate-x-1/2 bg-primary text-white rounded-xl p-2 tabular-nums animate-in slide-in-from-bottom fade-in transition-all">
          <Button size="icon" variant="ghost" className="size-8 hover:text-primary" onClick={() => clearSelection()}>
            <IconX />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 hover:text-primary mr-2"
            onClick={() => setSelection(files.map((file) => file.documentId))}>
            <IconSelectAll />
          </Button>
          {selection.length} item{selection.length > 1 && "s"} selected
          <MoveSelector sourceFiles={selectedFiles.filter(Boolean) as S3File[]} onMove={() => clearSelection()}>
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

export default memo(FileList)
