import { useCallback, useEffect, useState } from "react"
import {
  createKnowledgeBaseFolder,
  deleteDocumentById,
  listDocumentsByPath,
  S3FolderExtensions,
  uploadToKnowledgeBase,
} from "@/services/allServices"
import type { S3File, UploadProgress } from "@/types/s3"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { HTTPError } from "ky"
import { useLocation } from "react-router"
import { toast } from "sonner"

import dayjs from "@/lib/dayjs"
import { validateFiles } from "@/lib/fileUtils"

export function useFileManager({
  path,
  sort = { updateDate: "desc" },
}: {
  path: string[]
  sort: { [k: string]: "asc" | "desc" }
}) {
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([])
  const location = useLocation()
  const pathname = location.pathname
  const queryClient = useQueryClient()

  const {
    data: files = [],
    isFetching,
    refetch: refetchFiles,
  } = useQuery({
    queryKey: ["files", path],
    queryFn: async () => {
      try {
        const fullPath = path.join("/")
        const response = await listDocumentsByPath(fullPath, true)

        // Transform the response to match the expected S3File format
        const transformedFiles = response.documents.map((item) => ({
          name: item.name,
          path: item.path, // virtual_path
          documentId: item.document_id,
          uploadDate: item.uploadDate ? dayjs.utc(item.uploadDate).toISOString() : "",
          size: item.size.toString(),
          isFolder: item.isFolder,
          isIngested: item.isIngested,
        }))
        return sorter(transformedFiles)
      } catch (error) {
        console.error("Error fetching files:", error)
        toast.error("Error", {
          description: "Failed to load files. Please try again later.",
          dismissible: true,
        })
        return []
      }
    },
    refetchInterval: (query) => {
      if (!pathname.startsWith("/files")) {
        return false
      }

      const state = queryClient.getQueryState<Record<string, number>[]>(["import", "progress"])

      const importingFiles =
        state?.data?.filter((file) => file.failed_files + file.imported_files !== file.total_files) ?? []
      if (importingFiles.length) {
        return 2000
      }

      const ingestingFiles = query.state.data?.filter((file) => file.isIngested === false) ?? []
      if (ingestingFiles.length) {
        return 2000 // refetch every 2 seconds
      }
      return false
    },
  })

  const sorter = useCallback(
    function (files: S3File[] = []) {
      return files.sort((a, b) => {
        // Prioritize folders over files
        if (a.isFolder && !b.isFolder) {
          return -1
        }
        if (!a.isFolder && b.isFolder) {
          return 1
        }

        // Both are folders or both are files, sort by selected criteria
        if (sort.updateDate) {
          return sortByUpdateDate(a, b, sort.updateDate) ? -1 : 1
        }
        if (sort.name) {
          return sortByName(a, b, sort.name)
        }
        return 0
      })
    },
    [sort],
  )

  useEffect(() => {
    queryClient.setQueryData(["files", path], sorter)
  }, [sort])

  function sortByName(a: S3File, b: S3File, direction: "asc" | "desc") {
    if (direction === "asc") {
      return a.name.localeCompare(b.name)
    } else {
      return a.name.localeCompare(b.name) * -1
    }
  }

  function sortByUpdateDate(a: S3File, b: S3File, direction: "asc" | "desc") {
    if (direction === "asc") {
      return dayjs(a.uploadDate).isBefore(b.uploadDate)
    } else {
      return dayjs(a.uploadDate).isAfter(b.uploadDate)
    }
  }

  const createFolder = async (name: string) => {
    const fullPath = [...path, name].join("/")
    await createKnowledgeBaseFolder(fullPath)
    refetchFiles()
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
        ...validFiles.map((file) => ({
          name: file.name,
          progress: 0,
          size: file.size,
          path: currentPath,
        })),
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
        setUploadProgress((prev) => prev.filter((f) => f.name !== file.name))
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
          toast.error("Upload failed", {
            description: description || "There was an error uploading your file.",
            dismissible: true,
          })
        }
      }
    }
    if (filesUploaded > 0) {
      await refetchFiles()
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }
  }

  const handleDelete = async (documentIds: string[], callback?: (documentId: string) => void, silent = false) => {
    try {
      const filesToDelete = files.filter((file) => file.documentId && documentIds.includes(file.documentId))
      for (const fileToDelete of filesToDelete) {
        const response = await deleteDocumentById(fileToDelete.documentId)
        if (!response.ok) throw new Error("Failed to delete file")
        if (callback) {
          callback(fileToDelete.documentId)
        }
        queryClient.setQueryData(["files", path], (files: S3File[] = []) =>
          files.filter((file) => file.documentId !== fileToDelete.documentId),
        )
        await queryClient.invalidateQueries({
          queryKey: ["documents", "list"],
        })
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
    files,
    resetFileProgress,
    uploadProgress,
    isLoading: isFetching && !files.length,
    createFolder,
    handleFileUpload,
    handleDelete,
  }
}
