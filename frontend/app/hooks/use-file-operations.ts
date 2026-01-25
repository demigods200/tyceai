import {
  createKnowledgeBaseFolder,
  createKnowledgeBaseFolderTree,
  retryDocumentIngestion,
  S3Folder,
  S3FolderExtensions,
  uploadDocument,
} from "@/services/allServices"
import { useFileStore } from "@/stores/file-store"
import { useUploadStore } from "@/stores/upload-store"
import { useWorkspaceStore } from "@/stores/workspace-store"
import type { DocumentMetadata, FileListPageData, S3File, UploadProgress } from "@/types/s3"
import { useQueryClient } from "@tanstack/react-query"
import type { InfiniteData } from "@tanstack/react-query"
import { HTTPError } from "ky"
import pLimit from "p-limit"
import { useLocation, useSearchParams } from "react-router"
import { toast } from "sonner"

import apiClient from "@/lib/ky"

export function useFileOperations(path: string[]) {
  const location = useLocation()
  const pathname = location.pathname
  const [searchParams] = useSearchParams()
  const query = searchParams.get("q") ?? ""

  const { uploadProgress, setUploadProgress } = useUploadStore()

  const { tabs, setTabs, currentTab, setCurrentTab } = useWorkspaceStore((state) => state)

  const queryClient = useQueryClient()

  const createFolder = async (name: string) => {
    if (name.includes("/") || name.includes("\\")) {
      throw new Error(`Folder name cannot contain "/" or "\\"`)
    }
    const isSharedDrive = path[0] === "shared-drives"
    const rootPath = isSharedDrive ? "shared-drives" : S3Folder.DOCUMENTS
    let fullPath = query ? [rootPath, name].join("/") : [...path, name].join("/")
    await createKnowledgeBaseFolder(fullPath)
    queryClient.invalidateQueries({
      queryKey: ["files"],
    })
  }

  const handleFileUpload = async (files: FileList | File[], path: string[], silent = false) => {
    if (!files.length) return

    const currentPath = path.join("/")

    const allowedExtensions = S3FolderExtensions[S3Folder.DOCUMENTS] || []
    const allFiles = Array.from(files)
    const unsupportedExtensions = new Set<string>()
    const validFiles = allFiles
      .filter((file) => {
        const extension = file.name.split(".").pop()?.toLowerCase()
        const isValid = extension && allowedExtensions.includes(extension)
        if (!isValid && extension) {
          unsupportedExtensions.add(`.${extension}`)
        }
        return isValid
      })
      .map((file) => [crypto.randomUUID(), file] as const)

    const skippedCount = allFiles.length - validFiles.length
    if (skippedCount > 0 && !silent) {
      const extensions = [...unsupportedExtensions].join(", ")
      toast.error(
        `${skippedCount} file${skippedCount > 1 ? "s" : ""} skipped due to unsupported file extension: ${extensions}`,
      )
    }

    if (!validFiles.length) return

    // Create an AbortController for each file so uploads can be cancelled from UI
    const controllers = new Map<string, AbortController>()
    for (const [id] of validFiles) {
      controllers.set(id, new AbortController())
    }

    // Initialize progress for all files to 0
    if (!silent) {
      setUploadProgress((prev) => [
        ...prev,
        ...validFiles.map(([id, file]) => {
          let relativePath
          if ((file as any).webkitRelativePath) {
            relativePath = (file as any).webkitRelativePath.split("/").slice(0, -1).join("/")
          } else if ((file as any).path) {
            relativePath = (file as any).path.split("/").slice(1, -1).join("/")
          }
          return {
            id,
            name: file.name,
            progress: 0,
            size: file.size,
            path: currentPath,
            relativePath,
            abortController: controllers.get(id),
          }
        }),
      ])
    }
    let filesUploaded = 0

    const progressHandler = silent
      ? undefined
      : (fileName: string, attrs: Partial<UploadProgress>) => {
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

    const getPathToUpload = (file: File) => {
      let extraPath: string = "" // to preserve folder structure when uploading

      // For folder uploads (webkitdirectory)
      if ((file as any).webkitRelativePath) {
        // Extract folder path: "my-folder/subfolder/file.txt" → "my-folder/subfolder"
        extraPath = (file as any).webkitRelativePath.split("/").slice(0, -1).join("/")
      }
      // For drag & drop
      else if ((file as any).path) {
        extraPath = (file as any).path.split("/").slice(1, -1).join("/")
      }

      // Build the full path
      let fullPath = currentPath
      if (extraPath) {
        // Ensure currentPath ends with / if it's a folder path
        if (!fullPath.endsWith("/")) {
          fullPath += "/"
        }
        fullPath += extraPath
      }

      return fullPath
    }

    async function upload(id: string, file: File) {
      try {
        const pathToUpload = getPathToUpload(file)
        const createFolders = false
        const controller = controllers.get(id)
        await uploadDocument(
          file,
          pathToUpload,
          progressHandler,
          undefined,
          "documents",
          createFolders,
          controller?.signal,
        )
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
          setUploadProgress((prev) => prev.map((f) => (f.id === id ? { ...f, error: new Error(description) } : f)))
        }
      }
    }

    const uniqueFolders = [...new Set(Array.from(files).map((file) => getPathToUpload(file)))]
    let folderCreationResponse
    try {
      folderCreationResponse = await createKnowledgeBaseFolderTree(uniqueFolders)
    } catch (error) {
      // Handle folder creation errors (e.g., permission denied for shared-drives)
      if (error instanceof HTTPError) {
        try {
          const data = await error.response.json()
          toast.error(data.detail || "Failed to create folders")
        } catch {
          toast.error("Failed to create folders")
        }
      } else {
        toast.error(error instanceof Error ? error.message : "Failed to create folders")
      }
      // Mark all files as failed
      if (!silent) {
        setUploadProgress((prev) =>
          prev.map((f) =>
            validFiles.some(([id]) => id === f.id) ? { ...f, error: new Error("Failed to create parent folder") } : f,
          ),
        )
      }
      return
    }
    const failedFolders = folderCreationResponse.failed_paths.map((failedPath) => failedPath.path)
    await queryClient.invalidateQueries({ queryKey: ["files", pathname] })

    const concurrency_limit = pLimit(10)
    await Promise.allSettled(
      validFiles.map(([id, file]) => {
        if (failedFolders.includes(getPathToUpload(file))) {
          setUploadProgress((prev) =>
            prev.map((f) => (f.id === id ? { ...f, error: new Error("Failed to create parent folder") } : f)),
          )
          return Promise.resolve()
        }
        return concurrency_limit(() => upload(id, file))
      }),
    )

    // Always invalidate queries after uploads complete to ensure UI is up to date
    // This handles cases where files are canceled but others succeed
    // Get current state from store after all uploads settle
    const currentProgress = useUploadStore.getState().uploadProgress
    const hasSuccessfulUploads = filesUploaded > 0 || currentProgress.some((f) => f.progress === 100 && !f.error)

    if (hasSuccessfulUploads) {
      await queryClient.invalidateQueries({ queryKey: ["files", pathname] })
      await queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
    }
  }

  const handleDelete = async (documentIds: string[], callback?: (documentId: string) => void, silent = false) => {
    try {
      // Get infinite query data structure - need sort to match the query key
      const { sort } = useFileStore.getState()
      const infiniteData = queryClient.getQueryData<InfiniteData<FileListPageData>>(["files", pathname, query, sort])

      // Flatten all pages to find files to delete
      const allFiles = infiniteData?.pages.flatMap((page) => page.files) ?? []
      const filesToDelete = allFiles.filter((file) => file.documentId && documentIds.includes(file.documentId))

      const response = await apiClient.post("kb-document/bulk", {
        json: { operation: "delete", document_ids: documentIds },
      })

      if (response.ok) {
        // remove/close all the tabs that have documentIds that need to be deleted.
        // This helps in clearing up deleted files from active workspace view.
        const updatedTabs = tabs.filter((tab) => !(tab.documentId && documentIds.includes(tab.documentId)))
        setTabs(updatedTabs)

        // Handle current tab switching if the current tab is being closed
        if (currentTab?.documentId && documentIds.includes(currentTab.documentId)) {
          if (updatedTabs.length > 0) {
            setCurrentTab(updatedTabs[0])
          } else {
            setCurrentTab(undefined)
          }
        }

        // Invalidate all file list queries (including all sort variations)
        // This ensures the UI updates immediately after deletion
        await queryClient.invalidateQueries({
          queryKey: ["files", pathname],
        })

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
          description: `Item${filesToDelete.length > 1 ? "s" : ""} deleted successfully`,
          dismissible: true,
        })
      }
    } catch (error) {
      console.error("Error deleting Item:", error)
      if (!silent && error instanceof Error) {
        toast.error("Delete failed", {
          description: error.message || "Could not delete the item.",
          dismissible: true,
        })
      }
    }
  }

  const handleMakeCopy = async (document_id: string, customName: string): Promise<DocumentMetadata> => {
    if (!document_id) {
      toast.error("Document ID is not available")
      throw new Error("Document ID is not available")
    }
    try {
      const requestBody = { new_name: customName }
      const response = await apiClient.post(`kb-document/${document_id}/copy`, {
        json: requestBody,
      })
      await queryClient.invalidateQueries({ queryKey: ["files", pathname] })

      toast.success("File copied successfully")
      return response.json()
    } catch (error) {
      console.error("Copy failed:", error)
      toast.error("Failed to copy file")
      throw error
    }
  }

  const resetFileProgress = () => {
    setUploadProgress([])
  }

  const handleRetryIngestion = async (documentId: string) => {
    try {
      await retryDocumentIngestion(documentId)
      await queryClient.invalidateQueries({ queryKey: ["files", pathname] })
    } catch (error) {
      console.error("Retry ingestion failed:", error)
      toast.error("Retry failed", {
        description: error instanceof Error ? error.message : "Could not retry ingestion.",
        dismissible: true,
      })
      throw error
    }
  }

  return {
    resetFileProgress,
    uploadProgress,
    createFolder,
    handleFileUpload,
    handleDelete,
    handleMakeCopy,
    handleRetryIngestion,
  }
}
