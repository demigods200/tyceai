import type { S3File } from "@/types/s3"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { stripTrailingSlash } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"

type MoveFilesParams = {
  filesToMove: S3File[]
  destinationFolder: string
}

export function useMoveFiles(options?: { onSuccess?: (destinationFolder: string) => void }) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ filesToMove, destinationFolder }: MoveFilesParams) => {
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
      return { filesToMove, destinationFolder }
    },
    onSuccess: (_, variables) => {
      // Invalidate all file list queries since we don't track pathname here
      // This is broad but ensures UI consistency after moving files
      queryClient.invalidateQueries({ queryKey: ["files"] })

      const itemCount = variables.filesToMove.length
      toast.success(`${itemCount} ${itemCount === 1 ? "item" : "items"} moved successfully`)

      options?.onSuccess?.(variables.destinationFolder)
    },
    onError: (error) => {
      console.error("Move failed:", error)
      toast.error("Failed to move items")
    },
  })
}
