import { useRef } from "react"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileOperations } from "@/hooks/use-file-operations"
import type { S3File } from "@/types/s3"
import {
  IconArrowForward,
  IconCopy,
  IconDownload,
  IconEdit,
  IconLoader2,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react"

import { getParentPath } from "@/lib/fileUtils"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../ui/context-menu"
import CopyDialog from "./copy-dialog"
import DeleteConfirmation from "./delete-confirmation"
import ManageAccessDialog from "./manage-access-dialog"
import MoveSelector from "./move-selector"
import RenameDialog from "./rename-dialog"

type Props = {
  files: S3File[]
  path: string[]
  onDelete?: (id: string) => void
  children: React.ReactNode
  onOpenChange?: (open: boolean) => void
}

export default function FileContextMenu({ children, files, path, onDelete, onOpenChange }: Props) {
  const { download, isDownloading } = useDownloadFile()
  const { handleDelete } = useFileOperations(path)
  const closeRef = useRef<HTMLDivElement>(null)
  // trigger select event on hidden context menu item to close context menu
  const closeContextMenu = () => {
    closeRef.current?.click()
  }
  if (files.length === 0)
    return (
      <ContextMenu>
        <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
        <ContextMenuContent className="bg-white opacity-0">
          <ContextMenuItem className="hidden" ref={closeRef} />
        </ContextMenuContent>
      </ContextMenu>
    )
  const file = files[0]
  // Extract parent folder path from file's actual path instead of URL path
  // This ensures rename works correctly even from search results
  const parentPath = getParentPath(file.path)
  return (
    <ContextMenu onOpenChange={onOpenChange}>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="bg-white">
        <ContextMenuItem className="hidden" ref={closeRef} />
        {files.length === 1 && (
          <RenameDialog
            documentId={file.documentId}
            currentName={file.name}
            currentPath={parentPath}
            isFolder={file.isFolder}
            onPopoverClose={closeContextMenu}>
            <ContextMenuItem onSelect={(e) => e.preventDefault()}>
              <IconEdit />
              Rename
            </ContextMenuItem>
          </RenameDialog>
        )}
        <MoveSelector
          sourceFiles={files}
          onMove={(_) => {
            closeContextMenu()
          }}>
          <ContextMenuItem onSelect={(e) => e.preventDefault()}>
            <IconArrowForward />
            Move {files.length === 1 ? "" : `${files.length} items`}
          </ContextMenuItem>
        </MoveSelector>
        <ManageAccessDialog path={path} filePath={file.path} onPopoverClose={closeContextMenu}>
          <ContextMenuItem onSelect={(e) => e.preventDefault()}>
            <IconUsers />
            Manage Access
          </ContextMenuItem>
        </ManageAccessDialog>
        {!file.isFolder && files.length === 1 && (
          <CopyDialog
            documentId={file.documentId}
            currentName={file.name}
            currentPath={parentPath}
            onPopoverClose={closeContextMenu}>
            <ContextMenuItem onSelect={(e) => e.preventDefault()}>
              <IconCopy />
              Make a Copy
            </ContextMenuItem>
          </CopyDialog>
        )}
        {files.some((f) => !f.isFolder) && (
          <ContextMenuItem
            disabled={isDownloading}
            onClick={() => download(files.filter((f) => !f.isFolder).map((f) => f.documentId))}>
            {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
            {files.length === 1 ? "Download" : `Download ${files.filter((f) => !f.isFolder).length} files`}
          </ContextMenuItem>
        )}
        <DeleteConfirmation
          documentIds={files.map((file) => file.documentId)}
          filenames={files.map((file) => file.name)}
          handleDelete={(documentIds) => handleDelete(documentIds, onDelete)}
          onPopoverClose={closeContextMenu}>
          <ContextMenuItem
            data-testid="delete-file"
            className="text-red-600 hover:text-red-600"
            onSelect={(e) => e.preventDefault()}>
            <IconTrash />
            {files.length === 1 ? "Delete" : `Delete ${files.length} items`}
          </ContextMenuItem>
        </DeleteConfirmation>
      </ContextMenuContent>
    </ContextMenu>
  )
}
