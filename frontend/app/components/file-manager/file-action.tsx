import { useState } from "react"
import useDownloadFile from "@/hooks/use-download-file"
import { useFileOperations } from "@/hooks/use-file-operations"
import type { S3File } from "@/types/s3"
import { IconArrowForward, IconDots, IconDownload, IconEdit, IconLoader2, IconTrash } from "@tabler/icons-react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import apiClient from "@/lib/ky"
import { Button } from "../ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import DeleteConfirmation from "./delete-confirmation"
import MoveSelector from "./move-selector"
import RenameDialog from "./rename-dialog"

type Props = {
  file: S3File
  path: string[]
  onDelete?: (id: string) => void
}

export function FileActions({ file, path, onDelete }: Props) {
  const { download, isDownloading } = useDownloadFile()
  const [openPopoverId, setOpenPopoverId] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const [moveDialog, setMoveDialog] = useState<{
    open: boolean
    documentId: string
    isFolder: boolean
    path: string
    name: string
  } | null>(null)
  const { mutate: moveDocumentOrFolder, isPending: isMoving } = useMutation({
    mutationFn: async ({
      documentId,
      destinationFolder,
      fileName,
    }: {
      documentId: string
      destinationFolder: string
      fileName: string
    }) => {
      const newVirtualPath = `${destinationFolder}/${fileName}`
      await apiClient.post("kb-document/rename", {
        json: {
          document_id: documentId,
          new_virtual_path: newVirtualPath,
        },
      })
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["files", path] })
      const destinationPath = variables.destinationFolder.split("/")
      queryClient.invalidateQueries({ queryKey: ["files", destinationPath] })

      setMoveDialog(null)
      toast.success("File moved successfully")
    },
    onError: (error) => {
      console.error("Move failed:", error)
      toast.error("Failed to move file")
    },
  })
  const { handleDelete } = useFileOperations(path)

  return (
    <>
      <Popover
        open={openPopoverId === file.documentId}
        onOpenChange={(open) => setOpenPopoverId(open ? file.documentId : null)}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            data-testid="file-options"
            className="text-[#828282] size-5 px-2"
            onClick={(e) => {
              e.stopPropagation()
              setOpenPopoverId(file.documentId)
            }}>
            <IconDots className="size-5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="flex flex-col w-40 p-1 rounded-xl">
          <RenameDialog
            documentId={file.documentId}
            currentName={file.name}
            currentPath={path}
            isFolder={file.isFolder}
            onPopoverClose={() => setOpenPopoverId(null)}>
            <Button className="justify-start gap-4 p-2 rounded-xl" variant="ghost" onClick={(e) => e.stopPropagation()}>
              <IconEdit />
              Rename
            </Button>
          </RenameDialog>
          <Button
            className="justify-start gap-4 p-2 rounded-xl"
            variant="ghost"
            disabled={isMoving}
            onClick={(e) => {
              e.stopPropagation()
              setMoveDialog({
                open: true,
                documentId: file.documentId,
                isFolder: file.isFolder,
                path: file.path,
                name: file.name,
              })
              setOpenPopoverId(null)
            }}>
            {isMoving ? <IconLoader2 className="animate-spin" /> : <IconArrowForward />}
            Move
          </Button>
          {!file.isFolder && (
            <Button
              className="justify-start gap-4 p-2 rounded-xl"
              variant="ghost"
              disabled={isDownloading}
              onClick={(e) => {
                e.stopPropagation()
                download([file.documentId])
                setOpenPopoverId(null)
              }}>
              {isDownloading ? <IconLoader2 className="animate-spin" /> : <IconDownload />}
              Download
            </Button>
          )}
          <DeleteConfirmation
            documentIds={[file.documentId]}
            filenames={[file.name]}
            handleDelete={(documentIds) => handleDelete(documentIds, onDelete)}
            onPopoverClose={() => setOpenPopoverId(null)}>
            <Button
              data-testid="delete-file"
              className="justify-start p-2 gap-4 rounded-xl text-red-600 hover:text-red-600"
              variant="ghost"
              disabled={isDownloading}
              onClick={(e) => {
                e.stopPropagation()
              }}>
              <IconTrash />
              Delete
            </Button>
          </DeleteConfirmation>
        </PopoverContent>
      </Popover>

      {moveDialog && (
        <MoveSelector
          open={moveDialog.open}
          onOpenChange={(open) => setMoveDialog(open ? moveDialog : null)}
          sourceDocumentId={moveDialog.documentId}
          sourceIsFolder={moveDialog.isFolder}
          sourcePath={moveDialog.path}
          onMove={(destinationFolder) => {
            moveDocumentOrFolder({
              documentId: moveDialog.documentId,
              destinationFolder: destinationFolder,
              fileName: moveDialog.name,
            })
          }}
        />
      )}
    </>
  )
}
