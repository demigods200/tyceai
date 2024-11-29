"use client"

import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { S3Folder } from "@/services/uploadService"

import FileUploadButton from "@/components/shared/FileUploadButton"
import FileList from "./FileList"

export default function KnowledgeBaseManager() {
  const [uploadProgress, setUploadProgress] = useState({})
  const [files, setFiles] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    fetchInitialFiles()
  }, [])

  const fetchInitialFiles = async () => {
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/s3/list?` +
          new URLSearchParams({
            folder: S3Folder.KNOWLEDGE_BASE_UPLOADS,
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

  const handleUploadProgress = (fileName, progress) => {
    setUploadProgress((prev) => ({
      ...prev,
      [fileName]: progress,
    }))
  }

  const handleUploadComplete = (fileName, fileSize) => {
    // Remove from progress
    setUploadProgress((prev) => {
      const newProgress = { ...prev }
      delete newProgress[fileName]
      return newProgress
    })

    // Add to files list
    const newFile = {
      id: `${S3Folder.KNOWLEDGE_BASE_UPLOADS}/${fileName}`,
      name: fileName,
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
            key: file.id,
          }),
      )

      if (!response.ok) throw new Error("Failed to get download URL")
      const { url } = await response.json()

      // Open in new tab or trigger download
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
        body: JSON.stringify({ key: file.id }),
      })

      if (!response.ok) throw new Error("Failed to delete file")

      setFiles(files.filter((f) => f.id !== file.id))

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

  return (
    <div className="space-y-6">
      <FileUploadButton
        folderType={S3Folder.KNOWLEDGE_BASE_UPLOADS}
        onUploadProgress={handleUploadProgress}
        onUploadComplete={handleUploadComplete}
      />
      <FileList
        files={files}
        uploadProgress={uploadProgress}
        onDownload={handleDownload}
        onDelete={handleDelete}
        isLoading={isLoading}
      />
    </div>
  )
}
