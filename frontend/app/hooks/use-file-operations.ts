import {
  createKnowledgeBaseFolder,
  deleteDocumentById,
  S3FolderExtensions,
  uploadToKnowledgeBase,
} from "@/services/allServices"
import { useUploadStore } from "@/stores/upload-store"
import type { S3File, UploadProgress } from "@/types/s3"
import { useQueryClient } from "@tanstack/react-query"
import { HTTPError } from "ky"
import { toast } from "sonner"

import { validateFiles } from "@/lib/fileUtils"
import apiClient from "@/lib/ky"

export function useFileOperations(path: string[]) {
  const { uploadProgress, setUploadProgress } = useUploadStore()
  const queryClient = useQueryClient()

  const createFolder = async (name: string) => {
    if (name.includes("/") || name.includes("\\")) {
      throw new Error(`Folder name cannot contain "/" or "\\"`)
    }
    const fullPath = [...path, name].join("/")
    await createKnowledgeBaseFolder(fullPath)
    queryClient.invalidateQueries({ queryKey: ["files", path] })
  }

  const handleFileUpload = async (files: FileList | File[], path: string[], silent = false) => {
    if (!files.length) return

    let { validFiles, hasInvalidFiles } = validateFiles(files, path.at(0)!)

    if (hasInvalidFiles) {
      const allowedExtensions = S3FolderExtensions[path.at(0)!] || []
      toast.error("Invalid file type", {
        description: `Only ${allowedExtensions.map((ext) => `.${ext}`).join(", ")} files are allowed.`,
        dismissible: true,
      })
    }

    if (validFiles.length === 0) return

    const currentPath = path.join("/")

    // Initialize progress for all files to 0
    if (!silent) {
      setUploadProgress((prev) => [
        ...prev,
        ...validFiles.map((file) => {
          let relativePath
          if ((file as any).webkitRelativePath) {
            relativePath = (file as any).webkitRelativePath.split("/").slice(1, -1).join("/")
          } else if ((file as any).path) {
            relativePath = (file as any).path.split("/").slice(1, -1).join("/")
          }
          return {
            name: file.name,
            progress: 0,
            size: file.size,
            path: currentPath,
            relativePath,
          }
        }),
      ])
    }
    let filesUploaded = 0

    let progressHandler = undefined

    if (!silent) {
      progressHandler = (fileName: string, attrs: Partial<UploadProgress>) => {
        setUploadProgress((prev) =>
          prev.map((f) =>
            f.name === fileName
              ? {
                  ...f,
                  ...attrs,
                }
              : f,
          ),
        )
      }
    }

    for (const file of validFiles) {
      try {
        let extraPath: string = "" // to preserve folder structure when uploading

        // For folder uploads (webkitdirectory)
        if ((file as any).webkitRelativePath) {
          // Extract folder path: "my-folder/subfolder/file.txt" → "my-folder/subfolder"
          extraPath = (file as any).webkitRelativePath.split("/").slice(0, -1).join("/")
        }
        // For drag & drop
        else if ((file as any).path) {
          extraPath = (file as any).path.split("/").slice(0, -1).join("/")
        }

        const pathToUpload = currentPath + (extraPath ? "/" + extraPath : "")
        await uploadToKnowledgeBase(file, pathToUpload, progressHandler)
        filesUploaded += 1
      } catch (error) {
        if (error instanceof Error) {
          let description = error.message

          if (error instanceof HTTPError) {
            if (error.response) {
              try {
                const data = await error.response.json()
                description = data.detail || description
              } catch (e) {
                console.error(e)
              }
            }
          }

          description ||= "There was an error uploading your file."
          setUploadProgress((prev) =>
            prev.map((f) => (f.name === file.name ? { ...f, error: new Error(description) } : f)),
          )

          toast.error("Upload failed", {
            description,
            dismissible: true,
          })
        }
      }
    }
    if (filesUploaded > 0) {
      await queryClient.invalidateQueries({ queryKey: ["files", path] })
      await queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }
  }

  const handleDelete = async (documentIds: string[], callback?: (documentId: string) => void, silent = false) => {
    try {
      const files = queryClient.getQueryData<S3File[]>(["files", path])!
      const filesToDelete = files.filter((file) => file.documentId && documentIds.includes(file.documentId))

      const response = await apiClient.post("kb-document/bulk", {
        json: { operation: "delete", document_ids: documentIds },
      })

      if (response.ok) {
        queryClient.setQueryData(["files", path], (files: S3File[] = []) =>
          files.filter((file) => !documentIds.includes(file.documentId)),
        )
        await queryClient.invalidateQueries({
          queryKey: ["documents", "list"],
        })
        for (const fileToDelete of filesToDelete) {
          if (callback) {
            callback(fileToDelete.documentId)
          }
        }
      }

      const fileNamesToDelete = filesToDelete.map((file) => file.name)
      setUploadProgress((prev) => prev.filter((f) => !fileNamesToDelete.includes(f.name)))

      if (!silent) {
        toast.success("Success", {
          description: `File${filesToDelete.length > 1 ? "s" : ""} deleted successfully`,
          dismissible: true,
        })
      }
    } catch (error) {
      console.error("Error deleting file:", error)
      if (!silent && error instanceof Error) {
        toast.error("Delete failed", {
          description: error.message || "Could not delete the file.",
          dismissible: true,
        })
      }
    }
  }

  const resetFileProgress = () => {
    setUploadProgress([])
  }

  return {
    resetFileProgress,
    uploadProgress,
    createFolder,
    handleFileUpload,
    handleDelete,
  }
}
