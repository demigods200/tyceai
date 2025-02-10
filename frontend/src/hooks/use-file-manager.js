import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { deleteFileFromS3, uploadFilesToS3 } from "@/services/uploadService"

import { validateFiles } from "@/lib/fileUtils"

export function useFileManager(baseFolder, { path, onUploadFile, onDeleteFile, allowedExtensions } = {}) {
  const [files, setFiles] = useState([])
  const [rootFolders, setRootFolders] = useState([])
  const [uploadProgress, setUploadProgress] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  if (!onUploadFile) {
    onUploadFile = uploadFilesToS3
  }

  if (!onDeleteFile) {
    onDeleteFile = deleteFileFromS3
  }

  useEffect(() => {
    fetchFiles(path)
    fetchRootFolders()
  }, [path])

  const fetchFiles = async (path) => {
    try {
      const fullPath = [baseFolder]
      if (path) {
        fullPath.push(path)
      }
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/s3/list?` +
          new URLSearchParams({
            folder: fullPath.join("/"),
            include_folders: "true",
            recursive: "false",
          }),
      )

      if (!response.ok) throw new Error("Failed to fetch files")
      const data = await response.json()

      const sortedFiles = data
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

  const fetchRootFolders = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/s3/list?` +
          new URLSearchParams({
            folder: baseFolder,
            include_folders: "true",
            recursive: "false",
          }),
      )

      if (!response.ok) throw new Error("Failed to fetch files")
      const data = await response.json()

      const folders = data.filter((file) => file.name && file.isFolder)
      setRootFolders(folders)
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

  const createFolder = async (name) => {
    const fullPath = [baseFolder]
    if (path) {
      fullPath.push(path)
    }
    fullPath.push(name)
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/s3`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: fullPath.join("/"),
      }),
    })
    if (!path) {
      fetchRootFolders()
    }
    fetchFiles(path)
  }

  const handleFileUpload = async (files, path) => {
    if (!files.length) return

    const { validFiles, hasInvalidFiles } = validateFiles(files, allowedExtensions)

    if (hasInvalidFiles) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: `Only ${allowedExtensions.map((ext) => `.${ext}`).join(", ")} files are allowed.`,
      })
    }

    if (validFiles.length === 0) return

    const filePath = [baseFolder]
    if (path) {
      filePath.push(path)
    }

    for (const file of validFiles) {
      try {
        await onUploadFile(file, filePath.join("/"), (fileName, progress) => {
          setUploadProgress((prev) => ({ ...prev, [fileName]: progress }))
        })

        const newFile = {
          name: file.name,
          path: `${baseFolder}/${file.name}`,
          uploadDate: new Date().toISOString(),
          size: file.size,
          isFolder: false,
        }

        setFiles((prev) => [newFile, ...prev])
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
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/s3/get-download-url?` +
          new URLSearchParams({
            key: file.path,
          }),
      )

      if (!response.ok) throw new Error("Failed to get download URL")
      const { url } = await response.json()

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
    rootFolders,
    resetFileProgress,
    uploadProgress,
    isLoading,
    createFolder,
    handleFileUpload,
    handleDownload,
    handleDelete,
  }
}
