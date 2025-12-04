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
      // Invalidate source paths for all moved files
      const sourcePathsSet = new Set<string>()
      for (const file of variables.filesToMove) {
        const sourcePathArray = stripTrailingSlash(file.path).split("/").slice(0, -1)
        sourcePathsSet.add(JSON.stringify(sourcePathArray))
      }
      for (const pathJson of sourcePathsSet) {
        queryClient.invalidateQueries({ queryKey: ["files", JSON.parse(pathJson)] })
      }

      // Invalidate destination path
      const destinationPathArray = stripTrailingSlash(variables.destinationFolder).split("/")
      queryClient.invalidateQueries({ queryKey: ["files", destinationPathArray] })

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
