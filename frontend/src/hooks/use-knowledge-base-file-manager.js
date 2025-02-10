import { useEffect, useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { S3Folder, uploadToKnowledgeBase } from "@/services/uploadService"
import { Portal } from "@radix-ui/react-dialog"

import { KNOWLEDGE_BASE_FILE_EXTENSIONS, validateFiles } from "@/lib/fileUtils"

export function useKnowledgeBaseFileManager(path) {
  const [files, setFiles] = useState([])
  const [uploadProgress, setUploadProgress] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    fetchFiles(path)
  }, [path])

  const fetchFiles = async (path) => {
    try {
      const fullPath = [S3Folder.KNOWLEDGE_BASE_UPLOADS]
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

  const createFolder = async (name) => {
    const fullPath = [S3Folder.KNOWLEDGE_BASE_UPLOADS]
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
    fetchFiles(path)
  }

  const handleFileUpload = async (files, path) => {
    if (!files.length) return

    const { validFiles, hasInvalidFiles } = validateFiles(files, KNOWLEDGE_BASE_FILE_EXTENSIONS)

    if (hasInvalidFiles) {
      toast({
        variant: "destructive",
        title: "Invalid file type",
        description: `Only ${KNOWLEDGE_BASE_FILE_EXTENSIONS.map((ext) => `.${ext}`).join(", ")} files are allowed.`,
      })
    }

    if (validFiles.length === 0) return

    for (const file of validFiles) {
      try {
        await uploadToKnowledgeBase(file, path, (progress) => {
          setUploadProgress((prev) => ({ ...prev, [file.name]: progress }))
        })

        const newFile = {
          name: file.name,
          path: `${S3Folder.KNOWLEDGE_BASE_UPLOADS}/${file.name}`,
          uploadDate: new Date().toISOString(),
          size: file.size,
          isFolder: false,
        }

        setFiles((prev) => [newFile, ...prev])
        setUploadProgress((prev) => {
          const { [file.name]: _, ...rest } = prev
          return rest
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
  }

  const handleDelete = async (file) => {
    if (!confirm("Are you sure you want to delete this file?")) return

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/knowledge-base-document/${encodeURIComponent(file.path)}`,
        {
          method: "DELETE",
        },
      )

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

  return {
    files,
    uploadProgress,
    isLoading,
    createFolder,
    handleFileUpload,
    handleDownload,
    handleDelete,
  }
}
