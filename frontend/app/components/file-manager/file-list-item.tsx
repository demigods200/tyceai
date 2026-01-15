import { memo } from "react"
import type { WorkspaceMode } from "@/stores/workspace-store"
import type { S3File } from "@/types/s3"
import { IconFolder, IconLoader2, IconRefresh, IconRestore } from "@tabler/icons-react"
import { useNavigate } from "react-router"

import dayjs from "@/lib/dayjs"
import { formatFileSize } from "@/lib/fileUtils"
import { cn } from "@/lib/utils"
import FileTypeIcon from "../icons/file-type-icon"
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip"
import { FileActions } from "./file-action"

type OpenTabOptions = {
  documentId?: string | null
  mode?: WorkspaceMode
  chunk?: number
  inPlace?: boolean
  forceNewTab?: boolean
}

type Props = {
  file: S3File
  index: number
  files: S3File[]
  selection: string[]
  setSelection: (selection: string[] | ((selection: string[]) => string[])) => void
  dragOverFolderId: string | null
  isDraggingFiles: boolean
  draggedFiles?: S3File[]
  path: string[]
  docxPath?: string
  openDocxFile: (params: { documentId: string; filePath: string }) => void
  openTab: (options?: OpenTabOptions) => void
  onDragStart: (e: React.DragEvent, file: S3File) => void
  onDragEnd: () => void
  onDragOver: (e: React.DragEvent, folder: S3File) => void
  onDragLeave: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent, folder: S3File) => void
  setRightClickedFile: (file: S3File | undefined) => void
  selectedFiles: (S3File | undefined)[]
  removeFromSelected: (documentId: string) => void
  handleRetryIngestion: (documentId: string) => Promise<void>
}

function FileListItemComponent({
  file,
  index,
  files,
  selection,
  setSelection,
  dragOverFolderId,
  isDraggingFiles,
  draggedFiles,
  path,
  docxPath,
  openDocxFile,
  openTab,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  setRightClickedFile,
  selectedFiles,
  removeFromSelected,
  handleRetryIngestion,
}: Props) {
  const navigate = useNavigate()

  const isSelected = selection.includes(file.documentId)
  const isPrevSelected = selection.includes(files.at(index - 1)?.documentId ?? "") && index > 0
  const isNextSelected = selection.includes(files.at(index + 1)?.documentId ?? "") && index < files.length - 1
  const isDragOver = dragOverFolderId === file.documentId
  const isBeingDragged = isDraggingFiles && draggedFiles?.some((f) => f.documentId === file.documentId)

  return (
    <div
      role="listitem"
      draggable
      onDragStart={(e) => onDragStart(e, file)}
      onDragEnd={onDragEnd}
      {...(file.isFolder && {
        onDragOver: (e: React.DragEvent<HTMLDivElement>) => onDragOver(e, file),
        onDragLeave: onDragLeave,
        onDrop: (e: React.DragEvent<HTMLDivElement>) => onDrop(e, file),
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
          setSelection([])
          navigate("/files/" + file.path.split("/").slice(1, -1).join("/"))
        } else if (file.name.endsWith(".docx")) {
          openDocxFile({ documentId: file.documentId, filePath: file.path })
        } else {
          openTab({ documentId: file.documentId, mode: "editor" })
        }
      }}
      onClick={(e) => {
        e.preventDefault()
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
              const fileIndex = files.findIndex((f) => f.documentId === lastSelectedFile)
              let fileSlice =
                fileIndex > index ? files.slice(index, fileIndex + 1) : files.slice(fileIndex, index + 1).reverse()
              fileSlice = fileSlice.filter((f) => !oldFiles.includes(f.documentId))
              return oldFiles.concat(fileSlice.map((f) => f.documentId))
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
          <TooltipTrigger className="cursor-pointer">{!file.isFolder && dayjs().to(file.uploadDate)}</TooltipTrigger>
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
}

function areEqual(prev: Props, next: Props) {
  // Compare file properties
  const filePropsEqual =
    prev.file.documentId === next.file.documentId &&
    prev.file.name === next.file.name &&
    prev.file.uploadDate === next.file.uploadDate &&
    prev.file.size === next.file.size &&
    prev.file.ingestionStatus === next.file.ingestionStatus &&
    prev.file.path === next.file.path &&
    prev.file.isFolder === next.file.isFolder

  // Compare index (affects isPrevSelected/isNextSelected and shift-click logic)
  const indexEqual = prev.index === next.index

  // Compare files array - check if files at relevant positions (index-1, index, index+1) are the same
  const prevFile = prev.files[prev.index]
  const nextFile = next.files[next.index]
  const filesAtIndexEqual = prevFile?.documentId === nextFile?.documentId

  const prevFileBefore = prev.files[prev.index - 1]
  const nextFileBefore = next.files[next.index - 1]
  const fileBeforeEqual = prevFileBefore?.documentId === nextFileBefore?.documentId

  const prevFileAfter = prev.files[prev.index + 1]
  const nextFileAfter = next.files[next.index + 1]
  const fileAfterEqual = prevFileAfter?.documentId === nextFileAfter?.documentId

  // Compare selection - need full array comparison since isPrevSelected/isNextSelected depend on adjacent files
  const selectionEqual =
    prev.selection.length === next.selection.length &&
    prev.selection.every((id) => next.selection.includes(id)) &&
    next.selection.every((id) => prev.selection.includes(id))

  // Compare docxPath (affects loading spinner display)
  const docxPathEqual = prev.docxPath === next.docxPath

  // Compare drag-related props
  const dragPropsEqual =
    prev.dragOverFolderId === next.dragOverFolderId &&
    prev.isDraggingFiles === next.isDraggingFiles &&
    prev.draggedFiles?.length === next.draggedFiles?.length &&
    (prev.draggedFiles?.every((f) => next.draggedFiles?.some((nf) => nf.documentId === f.documentId)) ?? true)

  return (
    filePropsEqual &&
    indexEqual &&
    filesAtIndexEqual &&
    fileBeforeEqual &&
    fileAfterEqual &&
    selectionEqual &&
    docxPathEqual &&
    dragPropsEqual
  )
}
export const FileListItem = memo(FileListItemComponent, areEqual)
