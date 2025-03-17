import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { deleteFileFromS3, getDownloadUrl, S3FolderExtensions, uploadFileToS3 } from "@/services/s3Service"

import { validateFiles } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"

export function useFileManager({ path, onUploadFile, preProcessFile, onDeleteFile } = {}) {
  const [files, setFiles] = useState([])
  const [folderTree, setFolderTree] = useState({})
  const [uploadProgress, setUploadProgress] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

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
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load files. Please try again later.",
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
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load files. Please try again later.",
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
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: `Only ${allowedExtensions.map((ext) => `.${ext}`).join(", ")} files are allowed.`,
      })
    }

    if (validFiles.length === 0) return

    const currentPath = path.join("/")

    if (preProcessFile) {
      validFiles = await Promise.all(validFiles.map((file) => preProcessFile(file, currentPath)))
    }

    // Initialize progress for all files to 0
    setUploadProgress((prev) => ({
      ...prev,
      ...Object.fromEntries(validFiles.map((file) => [file.path, 0])),
    }))

    for (const file of validFiles) {
      try {
        const filePath = currentPath + (file.path?.split("/").slice(0, -1).join("/") ?? "")
        await onUploadFile(file, filePath, (fileName, progress) => {
          setUploadProgress((prev) => ({ ...prev, [fileName]: progress }))
        })
      } catch (error) {
        setUploadProgress((prev) => {
          const { [file.name]: _, ...rest } = prev
          return rest
        })

        toast({
          variant: "destructive",
          title: "Upload failed",
          description: error.message || "There was an error uploading your file.",
        })
      }
    }
    await fetchFiles(path)
  }

  const handleDelete = async (file) => {
    if (!confirm("Are you sure you want to delete this file?")) return

    try {
      const response = await onDeleteFile(file)

      if (!response.ok) throw new Error("Failed to delete file")

      setFiles(files.filter((f) => f.path !== file.path))

      toast({
        title: "Success",
        description: "File deleted successfully",
      })
    } catch (error) {
      console.error("Error deleting file:", error)
      toast({
        variant: "destructive",
        title: "Delete failed",
        description: error.message || "Could not delete the file.",
      })
    }
  }

  const handleDownload = async (file) => {
    try {
      const { url } = await getDownloadUrl(file.path)
      window.open(url, "_blank")
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Download failed",
        description: "Could not download the file.",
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
