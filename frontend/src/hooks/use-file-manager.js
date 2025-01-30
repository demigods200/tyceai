import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { uploadFilesToS3 } from "@/services/uploadService"

import { validateFiles } from "@/lib/fileUtils"

export function useFileManager(folder) {
  const [files, setFiles] = useState([])
  const [uploadProgress, setUploadProgress] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    fetchFiles()
  }, [folder])

  const fetchFiles = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/s3/list?` +
          new URLSearchParams({
            folder,
            include_folders: "false",
            recursive: "false",
          }),
      )

      if (!response.ok) throw new Error("Failed to fetch files")
      const data = await response.json()

      const sortedFiles = data
        .filter((file) => !file.isFolder)
        .sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate))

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

  const handleFileUpload = async (files) => {
    if (!files.length) return

    const { validFiles, hasInvalidFiles } = validateFiles(files)

    if (hasInvalidFiles) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: "Some files were not uploaded. Please check the allowed file types.",
      })
    }

    if (validFiles.length === 0) return

    try {
      const fileUploads = validFiles.map((file) => {
        const newFile = new File([file], `${folder}/${file.name}`, { type: file.type })
        return newFile
      })

      await uploadFilesToS3(fileUploads, handleUploadProgress, handleUploadComplete, (error) => {
        toast({
          variant: "destructive",
          title: "Upload failed",
          description: "There was an error uploading your files.",
        })
      })

      toast({
        title: "Success",
        description: "Files uploaded successfully",
      })
    } catch (error) {
      // Error handling is already done in the onError callback
    }
  }

  const handleUploadProgress = (fileName, progress) => {
    setUploadProgress((prev) => ({
      ...prev,
      [fileName]: progress,
    }))
  }

  const handleUploadComplete = (fileName, fileSize) => {
    setUploadProgress((prev) => {
      const newProgress = { ...prev }
      delete newProgress[fileName]
      return newProgress
    })

    const newFile = {
      name: fileName.split("/").pop(),
      path: fileName,
      size: fileSize,
      uploadDate: new Date().toISOString(),
      isFolder: false,
    }

    setFiles((prev) => [newFile, ...prev])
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

  const handleDelete = async (file) => {
    if (!confirm("Are you sure you want to delete this file?")) return

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/s3/delete`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: file.path }),
      })

      if (!response.ok) throw new Error("Failed to delete file")

      setFiles(files.filter((f) => f.path !== file.path))

      toast({
        title: "Success",
        description: "File deleted successfully",
      })
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Delete failed",
        description: "Could not delete the file.",
      })
    }
  }

  return {
    files,
    uploadProgress,
    isLoading,
    handleFileUpload,
    handleUploadProgress,
    handleUploadComplete,
    handleDownload,
    handleDelete,
  }
}
