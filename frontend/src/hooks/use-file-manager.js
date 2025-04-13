import { useEffect, useState } from "react"
import { deleteFileFromS3, getDownloadUrl, S3FolderExtensions, uploadFileToS3 } from "@/services/s3Service"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { validateFiles } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"

export function useFileManager({ path, onUploadFile, preProcessFile, onDeleteFile } = {}) {
  const [files, setFiles] = useState([])
  const [folderTree, setFolderTree] = useState({})
  const [uploadProgress, setUploadProgress] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const queryClient = useQueryClient()

  if (!onUploadFile) {
    onUploadFile = uploadFileToS3
  }

  if (!onDeleteFile) {
    onDeleteFile = deleteFileFromS3
  }

  useEffect(() => {
    fetchFiles(path)
  }, [path])

  useEffect(() => {
    fetchFileTree()
  }, [])

  const fetchFiles = async (path) => {
    try {
      setIsLoading(true)
      const fullPath = path ?? []
      const response = await apiClient.get("s3/list", {
        params: {
          folder: fullPath.join("/"),
          include_folders: "true",
          recursive: "false",
        },
      })

      if (response.status !== 200) throw new Error("Failed to fetch files")

      const sortedFiles = response.data
        // Put folders on top
        .sort((a, b) => (a.isFolder && !b.isFolder ? -1 : new Date(b.uploadDate) - new Date(a.uploadDate)))
      setFiles(sortedFiles)
    } catch (error) {
      console.error("Error fetching files:", error)
      toast.error("Error", {
        description: "Failed to load files. Please try again later.",
        dismissible: true,
      })
    } finally {
      setIsLoading(false)
    }
  }

  const fetchFileTree = async () => {
    try {
      const fileTreeResponse = await apiClient.get("s3/file-tree")
      setFolderTree(fileTreeResponse.data)
    } catch (error) {
      console.error("Error fetching files:", error)
      toast.error("Error", {
        description: "Failed to load files. Please try again later.",
        dismissible: true,
      })
    }
  }

  const createFolder = async (name) => {
    const fullPath = [...path, name]
    await apiClient.post("s3", {
      name: fullPath.join("/"),
    })
    fetchFileTree()
    fetchFiles(path)
  }

  const handleFileUpload = async (files, path) => {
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

    if (preProcessFile) {
      validFiles = await Promise.all(validFiles.map((file) => preProcessFile(file, currentPath)))
    }

    console.log({ uploadProgress })
    // Initialize progress for all files to 0
    setUploadProgress((prev) => ({
      ...prev,
      ...Object.fromEntries(validFiles.map((file) => [file.path, 0])),
    }))

    for (const file of validFiles) {
      try {
        const filePath = currentPath + (file.path?.split("/").slice(0, -1).join("/") ?? "")
        await onUploadFile(file, filePath, (fileName, progress) => {
          if (process.env.NODE_ENV !== "production") {
            console.log(`File upload progress for ${fileName}: ${progress}`)
          }
          setUploadProgress((prev) => ({ ...prev, [fileName]: progress }))
        })
      } catch (error) {
        setUploadProgress((prev) => {
          const { [file.name]: _, ...rest } = prev
          return rest
        })

        toast.error("Upload failed", {
          description: error.message || "There was an error uploading your file.",
          dismissible: true,
        })
      }
    }
    await fetchFiles(path)
    queryClient.invalidateQueries({ queryKey: ["documents", "list"] })
  }

  const handleDelete = async (file) => {
    if (!confirm("Are you sure you want to delete this file?")) return

    try {
      const response = await onDeleteFile(file)

      if (!response.ok) throw new Error("Failed to delete file")

      setFiles(files.filter((f) => f.path !== file.path))
      queryClient.invalidateQueries({ queryKey: ["documents", "list"] })

      toast.success("Success", {
        description: "File deleted successfully",
        dismissible: true,
      })
    } catch (error) {
      throw error
      console.error("Error deleting file:", error)
      toast.error("Delete failed", {
        description: error.message || "Could not delete the file.",
        dismissible: true,
      })
    }
  }

  const handleDownload = async (file) => {
    try {
      const { url } = await getDownloadUrl(file.path)
      window.open(url, "_blank")
    } catch (error) {
      toast.error("Download failed", {
        description: "Could not download the file.",
        dismissible: true,
      })
    }
  }

  const resetFileProgress = () => {
    setUploadProgress({})
  }

  return {
    files,
    folderTree,
    resetFileProgress,
    uploadProgress,
    isLoading,
    createFolder,
    handleFileUpload,
    handleDownload,
    handleDelete,
  }
}
