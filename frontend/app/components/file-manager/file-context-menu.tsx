import { useRef } from "react"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileOperations } from "@/hooks/use-file-operations"
import type { S3File } from "@/types/s3"
import { IconArrowForward, IconCopy, IconDownload, IconEdit, IconLoader2, IconTrash } from "@tabler/icons-react"

import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../ui/context-menu"
import CopyDialog from "./copy-dialog"
import DeleteConfirmation from "./delete-confirmation"
import MoveSelector from "./move-selector"
import RenameDialog from "./rename-dialog"

type Props = {
  file: S3File
  path: string[]
  onDelete?: (id: string) => void
  children: React.ReactNode
}

export default function FileContextMenu({ children, file, path, onDelete }: Props) {
  const { download, isDownloading } = useDownloadFile()
  const { handleDelete } = useFileOperations(path)
  const closeRef = useRef<HTMLDivElement>(null)

  // trigger select event on hidden context menu item to close context menu
  const closeContextMenu = () => {
    closeRef.current?.click()
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="bg-white">
        <ContextMenuItem className="hidden" ref={closeRef} />
        <RenameDialog
          documentId={file.documentId}
          currentName={file.name}
          currentPath={path}
          isFolder={file.isFolder}
          onPopoverClose={closeContextMenu}>
          <ContextMenuItem onSelect={(e) => e.preventDefault()}>
            <IconEdit />
            Rename
          </ContextMenuItem>
        </RenameDialog>
        <MoveSelector
          sourceDocumentId={file.documentId}
          sourceIsFolder={file.isFolder}
          sourcePath={file.path}
          sourceName={file.name}
          onMove={(_) => {
            closeContextMenu()
          }}>
          <ContextMenuItem onSelect={(e) => e.preventDefault()}>
            <IconArrowForward />
            Move
          </ContextMenuItem>
        </MoveSelector>
        {!file.isFolder && (
          <CopyDialog
            documentId={file.documentId}
            currentName={file.name}
            currentPath={path}
            onPopoverClose={closeContextMenu}>
            <ContextMenuItem onSelect={(e) => e.preventDefault()}>
              <IconCopy />
              Make a Copy
            </ContextMenuItem>
          </CopyDialog>
        )}
        {!file.isFolder && (
          <ContextMenuItem disabled={isDownloading} onClick={() => download([file.documentId])}>
            {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
            Download
          </ContextMenuItem>
        )}
        <DeleteConfirmation
          documentIds={[file.documentId]}
          filenames={[file.name]}
          handleDelete={(documentIds) => handleDelete(documentIds, onDelete)}
          onPopoverClose={closeContextMenu}>
          <ContextMenuItem
            data-testid="delete-file"
            className="text-red-600 hover:text-red-600"
            onSelect={(e) => e.preventDefault()}>
            <IconTrash />
            Delete
          </ContextMenuItem>
        </DeleteConfirmation>
      </ContextMenuContent>
    </ContextMenu>
  )
}
