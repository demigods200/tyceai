import { useCallback, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import {
  deleteFileFromKnowledgeBase,
  renameInKnowledgeBase,
  S3FolderExtensions,
  uploadToKnowledgeBase,
} from "@/services/allServices"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import dayjs from "@/lib/dayjs"
import { validateFiles } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"

export function useFileManager({
  path,
  sort = { updateDate: "desc" },
}: {
  path: string[]
  sort: { [k: string]: "asc" | "desc" }
}) {
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([])
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const {
    data: files,
    isFetching,
    refetch: refetchFiles,
  } = useQuery({
    queryKey: ["files", path],
    queryFn: async () => {
      try {
        const fullPath = path ?? []
        const response = await apiClient.get<S3File[]>("s3/list", {
          params: {
            folder: fullPath.join("/"),
            include_folders: "true",
            recursive: "false",
          },
        })

        if (response.status !== 200) throw new Error("Failed to fetch files")

        return sorter(response.data)
      } catch (error) {
        console.error("Error fetching files:", error)
        toast.error("Error", {
          description: "Failed to load files. Please try again later.",
          dismissible: true,
        })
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
    placeholderData: keepPreviousData,
  })

  const sorter = useCallback(
    function (files: S3File[] = []) {
      return files.sort((a, b) => {
        if (a.isFolder && !b.isFolder) {
          return -1
        }
        if (sort.updateDate && sortByUpdateDate(a, b, sort.updateDate)) {
          return -1
        }
        if (sort.name) {
          return sortByName(a, b, sort.name)
        }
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
    const fullPath = [...path, name]
    await apiClient.post("s3/", {
      name: fullPath.join("/"),
    })
    refetchFiles()
  }

  const handleFileUpload = async (files: FileList | File[], path: string[], silent = false) => {
    if (!files.length) return

    let { validFiles, hasInvalidFiles } = validateFiles(files, path.at(0))

    if (hasInvalidFiles) {
      const allowedExtensions = S3FolderExtensions[path.at(0)] || []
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
        ...validFiles.map((file) => ({ name: file.name, progress: 0, size: file.size, path: currentPath })),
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
        // @ts-expect-error path only exist when using drag and drop
        let extraPath: string = file.path?.split("/").slice(0, -1).join("/") ?? ""
        if (extraPath.startsWith(".")) {
          extraPath = extraPath.slice(1)
        }
        const filePath = currentPath + extraPath
        await uploadToKnowledgeBase(file, filePath, progressHandler)
        filesUploaded += 1
      } catch (error) {
        setUploadProgress((prev) => prev.filter((f) => f.name !== file.name))

        let description = error.message
        if (error.response) {
          try {
            const data = await error.response.json()
            description = data.detail || description
          } catch (e) {}
        }
        toast.error("Upload failed", {
          description: description || "There was an error uploading your file.",
          dismissible: true,
        })
      }
    }
    if (filesUploaded > 0) {
      await refetchFiles()
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }
  }

  const handleDelete = async (paths: string[], callback?: (path: string) => void, silent = false) => {
    try {
      const filesToDelete = files.filter((file) => paths.includes(file.path))
      for (const fileToDelete of filesToDelete) {
        const response = await deleteFileFromKnowledgeBase(fileToDelete.path, fileToDelete.isFolder)
        if (!response.ok) throw new Error("Failed to delete file")
        if (callback) {
          callback(fileToDelete.path)
        }
        queryClient.setQueryData(["files", path], (files: S3File[] = []) =>
          files.filter((file) => file.path !== fileToDelete.path),
        )
        await queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
        setUploadProgress((prev) => prev.filter((f) => !paths.includes(f.path)))
      }

      if (!silent) {
        toast.success("Success", {
          description: `File${filesToDelete.length > 0 ? "s" : ""} deleted successfully`,
          dismissible: true,
        })
      }
    } catch (error) {
      console.error("Error deleting file:", error)
      if (!silent) {
        toast.error("Delete failed", {
          description: error.message || "Could not delete the file.",
          dismissible: true,
        })
      }
    }
  }

  const handleRename = async (oldPath: string, newName: string) => {
    try {
      // Find the file to determine if it's a folder
      const fileToRename = files?.find((file) => file.path === oldPath)
      const isFolder = fileToRename?.isFolder || false

      // Extract the directory path and construct the new path
      const pathParts = oldPath.split("/")
      const oldFileName = pathParts.pop()
      const directoryPath = pathParts.join("/")
      const newPath = directoryPath ? `${directoryPath}/${newName}` : newName

      await renameInKnowledgeBase(oldPath, newPath, isFolder)

      // Update the local state optimistically
      queryClient.setQueryData(["files", path], (files: S3File[] = []) =>
        files.map((file) =>
          file.path === oldPath
            ? {
                ...file,
                path: newPath,
                name: newName,
              }
            : file,
        ),
      )

      // Refetch to ensure consistency
      await refetchFiles()

      // Invalidate related queries
      await queryClient.invalidateQueries({ queryKey: ["documents", "list"] })

      toast.success("Success", {
        description: `${isFolder ? "Folder" : "File"} renamed to ${newName}`,
        dismissible: true,
      })
    } catch (error) {
      console.error("Error renaming file:", error)

      let description = error.message
      if (error.response) {
        try {
          const data = await error.response.json()
          description = data.detail || description
        } catch (e) {}
      }

      toast.error("Rename failed", {
        description: description || "Could not rename the file.",
        dismissible: true,
      })
    }
  }

  const resetFileProgress = () => {
    setUploadProgress([])
  }

  return {
    files,
    resetFileProgress,
    uploadProgress,
    isLoading: isFetching && !files?.length,
    createFolder,
    handleFileUpload,
    handleDelete,
    handleRename,
  }
}
