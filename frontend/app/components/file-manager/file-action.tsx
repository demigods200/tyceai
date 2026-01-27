import { useState } from "react"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileOperations } from "@/hooks/use-file-operations"
import type { S3File } from "@/types/s3"
import {
  IconArrowForward,
  IconCopy,
  IconDots,
  IconDownload,
  IconEdit,
  IconLoader2,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react"

import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import CopyDialog from "./copy-dialog"
import DeleteConfirmation from "./delete-confirmation"
import ManageAccessDialog from "./manage-access-dialog"
import MoveSelector from "./move-selector"
import RenameDialog from "./rename-dialog"

type Props = {
  file: S3File
  path: string[]
  onDelete?: (id: string) => void
}

export function FileActions({ file, path, onDelete }: Props) {
  const { download, isDownloading } = useDownloadFile()
  const [open, setOpen] = useState(false)
  const { handleDelete } = useFileOperations(path)

  // Extract parent folder path from file's actual path instead of URL path
  // This ensures rename works correctly even from search results
  // Remove trailing slash for folders before splitting
  const normalizedPath = file.path.replace(/\/$/, "")
  const parentPath = normalizedPath.split("/").slice(0, -1)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          data-testid="file-options"
          className="text-[#828282] size-5 px-2"
          onClick={(e) => e.stopPropagation()}>
          <IconDots className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex flex-col w-40 p-1 rounded-xl data-[state=closed]:hidden"
        onClick={(e) => e.stopPropagation()}>
        <RenameDialog
          documentId={file.documentId}
          currentName={file.name}
          currentPath={parentPath}
          isFolder={file.isFolder}
          onPopoverClose={() => setOpen(false)}>
          <Button className="justify-start gap-4 p-2 rounded-xl" variant="ghost">
            <IconEdit />
            Rename
          </Button>
        </RenameDialog>
        <MoveSelector sourceFiles={[file]} onMove={() => setOpen(false)}>
          <Button className="justify-start gap-4 p-2 rounded-xl" variant="ghost">
            <IconArrowForward />
            Move
          </Button>
        </MoveSelector>
        {file.path?.startsWith("shared-drives") && (
          <ManageAccessDialog onPopoverClose={() => setOpen(false)}>
            <Button className="justify-start gap-4 p-2 rounded-xl" variant="ghost">
              <IconUsers />
              Manage Access
            </Button>
          </ManageAccessDialog>
        )}
        {!file.isFolder && (
          <CopyDialog
            documentId={file.documentId}
            currentName={file.name}
            currentPath={parentPath}
            onPopoverClose={() => setOpen(false)}>
            <Button className="justify-start gap-4 p-2 rounded-xl" variant="ghost">
              <IconCopy />
              Make a Copy
            </Button>
          </CopyDialog>
        )}
        {!file.isFolder && (
          <Button
            className="justify-start gap-4 p-2 rounded-xl"
            variant="ghost"
            disabled={isDownloading}
            onClick={(e) => {
              e.stopPropagation()
              download([file.documentId])
              setOpen(false)
            }}>
            {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
            Download
          </Button>
        )}
        <DeleteConfirmation
          documentIds={[file.documentId]}
          filenames={[file.name]}
          handleDelete={(documentIds) => handleDelete(documentIds, onDelete)}
          onPopoverClose={() => setOpen(false)}>
          <Button
            data-testid="delete-file"
            className="justify-start p-2 gap-4 rounded-xl text-red-600 hover:text-red-600"
            variant="ghost"
            disabled={isDownloading}>
            <IconTrash />
            Delete
          </Button>
        </DeleteConfirmation>
      </PopoverContent>
    </Popover>
  )
}
