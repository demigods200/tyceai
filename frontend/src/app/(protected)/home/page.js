"use client"

import React, { useRef, useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useIndexedDB } from "@/hooks/use-indexed-db"
import { useToast } from "@/hooks/use-toast"
import useUser from "@/hooks/use-user"
import { S3Folder, uploadFileToS3 } from "@/services/s3Service"
import { X } from "lucide-react"

import { ActionCard } from "@/components/home/ActionCard"
import SearchBar from "@/components/shared/SearchBar"
import { validateFiles } from "@/lib/fileUtils"
import { apiClient } from "@/lib/http"

export default function HomePage() {
  const router = useRouter()
  const [message, setMessage] = useState("")
  const [uploadingFiles, setUploadingFiles] = useState([])
  const [attachedFiles, setAttachedFiles] = useState([])
  const [isUploading, setIsUploading] = useState(false)
  const { saveFiles } = useIndexedDB()
  const { toast } = useToast()
  const fileInputRef = useRef(null)
  const user = useUser()
  const firstName = user?.user_metadata?.name?.split(" ").at(0)

  const handleFileAttachment = async (e) => {
    const { validFiles, hasInvalidFiles } = validateFiles(e.target.files)

    if (hasInvalidFiles) {
      toast({
        title: "Invalid file type",
        description: "Only .doc, .docx, .txt, and .md files are allowed.",
        variant: "destructive",
      })
    }

    if (validFiles.length === 0) return

    setIsUploading(true)
    setUploadingFiles(
      validFiles.map((file) => ({
        file,
        progress: 0,
        status: "pending",
      })),
    )

    try {
      for (const file of validFiles) {
        try {
          await uploadFileToS3(file, S3Folder.CHAT_UPLOADS_ORIGINAL, (fileName, progress) => {
            const originalFileName = fileName.replace(`${S3Folder.CHAT_UPLOADS_ORIGINAL}/`, "")
            setUploadingFiles((current) =>
              current.map((f) => (f.file.name === originalFileName ? { ...f, progress } : f)),
            )
          })
        } catch (error) {
          console.error("Upload error:", error)
          toast({
            variant: "destructive",
            title: "Upload failed",
            description: `Failed to upload ${file.name}.`,
          })
        }
      }
    } finally {
      setIsUploading(false)
    }
  }

  const handleFileDelete = (fileName) => {
    setAttachedFiles((prev) => prev.filter((file) => file.name !== fileName))
    setUploadingFiles((prev) => prev.filter((file) => file.file.name !== fileName))
  }

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) {
      e.preventDefault()
    }
    if (!message.trim() && attachedFiles.length === 0) return

    try {
      if (typeof window !== "undefined") {
        // for Vercel's build process on server side
        sessionStorage.setItem("initialMessage", message)
      }
      if (attachedFiles.length > 0) {
        await saveFiles(attachedFiles)
      }
      const response = await apiClient.post("/chat")
      router.push(`/chat-editor?chatId=${response.data.id}&isEditorVisible=false`)
    } catch (error) {
      console.error("Error saving files:", error)
      toast({
        title: "Error",
        description: "There was an error processing your request.",
        variant: "destructive",
      })
    }
  }

  const handleGenerateClick = async () => {
    // TODO: PROPER IMPLEMENTATION!
    try {
      if (attachedFiles.length > 0) {
        await saveFiles(attachedFiles)
      }
      router.push(`/chat-editor?documentUrl=${encodeURIComponent("Contract")}`)
    } catch (error) {
      console.error("Error processing generate click:", error)
      toast({
        title: "Error",
        description: "There was an error processing your request.",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center py-6 px-8 mt-[20vh]">
      <div className="max-w-4xl w-full space-y-10">
        {/* Header section */}
        <div className="space-y-2">
          <div className="relative">
            <div className="absolute -top-10 -left-10">
              <Image src="/tyce-logo-blue-bg.svg" alt="Tyce" width={60} height={60} />
            </div>
            <div className="flex items-center gap-2">
              <h1 className="text-5xl font-bold leading-normal">
                Welcome back
                {firstName && (
                  <>
                    , <span className="text-blue-600">{firstName}</span>
                  </>
                )}
              </h1>
            </div>
          </div>
        </div>

        <SearchBar
          message={message}
          placeholder="How can Tyce help you today?"
          setMessage={setMessage}
          onSubmit={handleSubmit}
          isUploading={isUploading}
          fileInputRef={fileInputRef}
          onFileChange={handleFileAttachment}
        />

        {uploadingFiles.length > 0 && (
          <div className="w-full flex flex-wrap gap-2 px-6">
            {uploadingFiles.map((file) => (
              <div key={file.file.name} className="flex items-center justify-between w-[280px] bg-white rounded-lg p-3">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Image src="/attached-file.svg" alt="Document" width={24} height={24} />
                  <span className="text-sm text-gray-700 truncate">{file.file.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  {file.progress < 100 && <span className="text-xs text-gray-500">{file.progress}%</span>}
                  <button
                    className="ml-2 text-gray-400 hover:text-gray-600"
                    onClick={() => handleFileDelete(file.file.name)}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Cards grid */}
        <div className="grid md:grid-cols-3 gap-4">
          <ActionCard title="Explore" description="opportunities for new deals" onClick={handleSubmit} />
          <ActionCard title="Analyze" description="your documents for deeper insights" onClick={handleSubmit} />
          <ActionCard title="Generate" description="a document from a template" onClick={() => handleGenerateClick()} />
        </div>
      </div>
    </div>
  )
}
